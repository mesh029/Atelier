import { requireUser } from '@/lib/current-user'
import { loadLessonTree, saveLessonTree } from '@/lib/books/store'
import type { StudyTree } from '@atelier/chess'
import { Chess } from 'chess.js'
import { validateFen } from '@atelier/chess'

type Context = { params: Promise<{ lessonId: string }> }

export async function GET(_request: Request, context: Context) {
  const user = await requireUser()
  const { lessonId } = await context.params
  const loaded = await loadLessonTree(user.id, lessonId)
  if (!loaded) return Response.json({ error: 'Lesson not found.' }, { status: 404 })
  return Response.json(loaded)
}

export async function PUT(request: Request, context: Context) {
  const user = await requireUser()
  const { lessonId } = await context.params
  const body = await request.json() as { tree?: StudyTree }
  if (!body.tree) return Response.json({ error: 'Missing study.' }, { status: 400 })
  for (const node of Object.values(body.tree.nodes ?? {})) {
    if (!validateFen(node.fen)) return Response.json({ error: 'A position in the study is not legal.' }, { status: 400 })
    if (!node.parentId || !node.san) continue
    const parent = body.tree.nodes[node.parentId]
    if (!parent) return Response.json({ error: 'A variation is disconnected.' }, { status: 400 })
    const game = new Chess(parent.fen)
    try {
      if (!game.move(node.san)) return Response.json({ error: `Illegal move ${node.san}.` }, { status: 400 })
    } catch {
      return Response.json({ error: `Illegal move ${node.san}.` }, { status: 400 })
    }
  }
  const saved = await saveLessonTree(user.id, lessonId, body.tree)
  if (!saved) return Response.json({ error: 'Lesson not found.' }, { status: 404 })
  return Response.json({ ok: true })
}
