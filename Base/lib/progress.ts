import { eq } from 'drizzle-orm'
import { chessProgress } from '@/lib/db/schema'
import { db } from '@/lib/db'

export type ChessProgress = {
  completedLessons: number
  accuracy: number
  attempts: number
  correctMoves: number
  solvedExercises: number
  completedChapters: string[]
  completedLessonIds: string[]
}

export const EMPTY_CHESS_PROGRESS: ChessProgress = {
  completedLessons: 0,
  accuracy: 0,
  attempts: 0,
  correctMoves: 0,
  solvedExercises: 0,
  completedChapters: [],
  completedLessonIds: [],
}

export async function getChessProgress(userId: string): Promise<ChessProgress> {
  const [record] = await db
    .select()
    .from(chessProgress)
    .where(eq(chessProgress.userId, userId))
    .limit(1)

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
