import { notFound, redirect } from 'next/navigation'
import { requireUser } from '@/lib/current-user'
import { getBook } from '@/lib/books/store'
import { ReviewEditor } from '@/components/review-editor'
import { AppShell } from '@/components/app-shell'

export default async function BookPage({ params }: { params: Promise<{ bookId: string }> }) {
  const user = await requireUser()
  const { bookId } = await params
  const detail = await getBook(user.id, bookId).catch(() => null)
  if (!detail) notFound()
  return (
    <AppShell
      active="/library"
      title={detail.book.title}
      intro={detail.book.error || 'Pick a chapter to study, or correct a diagram position if needed.'}
    >
      <p className="eyebrow">{detail.book.status}</p>
      {detail.book.status === 'uploaded' || detail.book.status === 'extracting' ? <p>Extraction is still running. Refresh in a moment.</p> : null}
      <ReviewEditor
        bookId={bookId}
        initialChapters={detail.chapters.map((chapter) => ({ id: chapter.id, title: chapter.title, startPage: chapter.startPage, endPage: chapter.endPage }))}
        initialPages={detail.pages.map((page) => ({
          id: page.id,
          pageNumber: page.pageNumber,
          text: page.text,
          diagramFen: page.diagramFen,
          diagramConfidence: page.diagramConfidence,
          diagramStatus: page.diagramStatus,
          imageUrl: page.imagePath ? `/api/books/${bookId}/pages/${page.id}` : null,
        }))}
      />
    </AppShell>
  )
}
