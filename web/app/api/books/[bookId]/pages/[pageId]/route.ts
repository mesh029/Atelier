import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { requireUser } from '@/lib/current-user'
import { getBook, isInsideUpload } from '@/lib/books/store'

type Context = { params: Promise<{ bookId: string; pageId: string }> }

export async function GET(_request: Request, context: Context) {
  const user = await requireUser()
  const { bookId, pageId } = await context.params
  const detail = await getBook(user.id, bookId)
  const page = detail?.pages.find((item) => item.id === pageId)
  if (!page?.imagePath || !isInsideUpload(user.id, page.imagePath)) return new Response('Not found.', { status: 404 })
  const bytes = await readFile(page.imagePath)
  const ext = path.extname(page.imagePath).toLowerCase()
  const type = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg'
  return new Response(new Uint8Array(bytes), { headers: { 'content-type': type, 'cache-control': 'private, max-age=3600' } })
}
