import { builtinById, rekeyTree, type StudyTree } from '@atelier/chess'
import { Chess } from 'chess.js'
import { validateFen } from '@atelier/chess'
import { requireUser } from '@/lib/current-user'
import { createLessonFromTree, listLessons, loadLessonTree } from '@/lib/books/store'

function assertTree(tree: StudyTree) {
  if (!tree?.rootId || !tree.nodes?.[tree.rootId]) throw new Error('The study is missing its starting position.')
  for (const node of Object.values(tree.nodes)) {
    if (!validateFen(node.fen)) throw new Error('A position in the study is not legal.')
    if (!node.parentId) continue
    const parent = tree.nodes[node.parentId]
    if (!parent) throw new Error('A variation is disconnected.')
    if (!node.san) continue
    const game = new Chess(parent.fen)
    let played
    try {
      played = game.move(node.san)
    } catch {
      played = null
    }
    if (!played) throw new Error(`Illegal move ${node.san}.`)
  }
}

export async function POST(request: Request) {
  const user = await requireUser()
  const body = await request.json() as {
    title?: string
    subtitle?: string
    copy?: string
    takeaway?: string
    tree?: StudyTree
    sourceId?: string
  }
  const source = body.sourceId ? builtinById(body.sourceId) : null
  const tree = body.tree ?? source?.tree
  if (!tree) return Response.json({ error: 'Nothing to save.' }, { status: 400 })
  try {
    assertTree(tree)
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : 'Invalid study.' }, { status: 400 })
  }
  const id = await createLessonFromTree({
    userId: user.id,
    title: body.title || source?.summary.title || tree.title || 'Saved study',
    subtitle: body.subtitle || source?.summary.subtitle || tree.subtitle || 'YOUR LIBRARY',
    copy: body.copy ?? source?.summary.copy ?? '',
    takeaway: body.takeaway ?? source?.summary.takeaway ?? '',
    tree: rekeyTree(tree),
  })
  return Response.json({ id })
}

export async function GET(request: Request) {
  const user = await requireUser()
  const id = new URL(request.url).searchParams.get('id')
  if (!id) {
    const rows = await listLessons(user.id)
    return Response.json({ lessons: rows.map((lesson) => ({ id: lesson.id, title: lesson.title, subtitle: lesson.subtitle, copy: lesson.copy, takeaway: lesson.takeaway, origin: 'saved' })) })
  }
  const loaded = await loadLessonTree(user.id, id)
  if (!loaded) return Response.json({ error: 'Lesson not found.' }, { status: 404 })
  return Response.json(loaded)
}
