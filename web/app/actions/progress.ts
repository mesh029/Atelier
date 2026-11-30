'use server'

import { markLessonComplete } from '@/lib/progress-store'
import { requireUser } from '@/lib/current-user'
import type { ChessProgress } from '@/lib/progress'

export async function recordChessProgress(event: { type: 'lessonComplete'; lessonId: string }): Promise<ChessProgress> {
  const user = await requireUser()
  if (!event || event.type !== 'lessonComplete') throw new Error('Invalid progress update.')
  return markLessonComplete(user.id, event.lessonId)
}
