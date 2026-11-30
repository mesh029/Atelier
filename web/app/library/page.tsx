import Link from 'next/link'
import { requireUser } from '@/lib/current-user'
import { BookUpload } from '@/components/book-upload'
import { AppShell } from '@/components/app-shell'
import { listBooks, listLessons } from '@/lib/books/store'
import { listImportedGames } from '@/lib/lichess/games'

export default async function LibraryPage() {
  const user = await requireUser()
  const [books, lessons, games] = await Promise.all([
    listBooks(user.id).catch(() => []),
    listLessons(user.id).catch(() => []),
    listImportedGames(user.id).catch(() => []),
  ])

  return (
    <AppShell
      active="/library"
      title="Your library"
      intro="Books, imported games, and custom positions all become lessons you can mark complete on the board."
    >
      <div className="home-grid">
        <Link className="home-card" href="/library/games"><strong>Import PGN / FEN</strong><span>{games.length} games</span></Link>
        <Link className="home-card" href="/library/lichess"><strong>Lichess sync</strong><span>Pull your recent openings</span></Link>
        <Link className="home-card" href="/study"><strong>Open study</strong><span>{lessons.length} saved lessons</span></Link>
      </div>

      <h2>Upload a book</h2>
      <BookUpload />

      <h2>Books</h2>
      <div className="book-list">
        {books.length === 0 && <p className="move-empty">No books yet.</p>}
        {books.map((book) => (
          <Link key={book.id} href={`/library/${book.id}`} className="book-row">
            <strong>{book.title}</strong>
            <span>{book.status}</span>
          </Link>
        ))}
      </div>

      <h2>Saved lessons</h2>
      <div className="book-list">
        {lessons.length === 0 && <p className="move-empty">Create a lesson from a book chapter or an imported game.</p>}
        {lessons.map((lesson) => (
          <Link key={lesson.id} href={`/study/${lesson.id}`} className="book-row">
            <strong>{lesson.title}</strong>
            <span>{lesson.subtitle || 'Lesson'}</span>
          </Link>
        ))}
      </div>
    </AppShell>
  )
}
