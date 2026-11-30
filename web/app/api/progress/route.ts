import { requireUser } from '@/lib/current-user'
import { markLessonComplete, readProgress } from '@/lib/progress-store'

export async function GET() {
  const user = await requireUser()
  return Response.json(await readProgress(user.id))
}

export async function POST(request: Request) {
  const user = await requireUser()
  const body = await request.json() as { lessonId?: string }
  if (!body.lessonId) return Response.json({ error: 'Missing lesson.' }, { status: 400 })
  try {
    return Response.json(await markLessonComplete(user.id, body.lessonId))
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : 'Could not save progress.' }, { status: 400 })
  }
}
