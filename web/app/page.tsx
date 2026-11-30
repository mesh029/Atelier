import Link from 'next/link'
import { builtinLessons } from '@atelier/chess'
import { AppShell } from '@/components/app-shell'
import { listBooks, listLessons } from '@/lib/books/store'
import { listImportedGames, recommendFromOpenings } from '@/lib/lichess/games'
import { requireUser } from '@/lib/current-user'
import { sampleCatalog } from '@/lib/samples/catalog'

export default async function HomePage() {
  const user = await requireUser()
  const [books, lessons, games, recommendations] = await Promise.all([
    listBooks(user.id).catch(() => []),
    listLessons(user.id).catch(() => []),
    listImportedGames(user.id).catch(() => []),
    recommendFromOpenings(user.id).catch(() => ({ openings: [], matches: [] })),
  ])
  const samples = sampleCatalog()

  return (
    <AppShell
      active="/"
      title={user.id === 'local-guest' ? 'Study with intention.' : `Welcome back, ${user.name.split(' ')[0]}.`}
      intro="Open an annotated game, step the moves, and read the notes that belong to each position. Upload books or sync Lichess when you are ready."
    >
      <div className="home-grid">
        <Link className="home-card" href="/study/corzo-capablanca"><strong>Sample: Capablanca</strong><span>Corzo–Capablanca, Havana 1901 — annotated Vienna Gambit.</span></Link>
        <Link className="home-card" href="/library"><strong>Library</strong><span>{books.length} books · upload PDFs and choose chapters.</span></Link>
        <Link className="home-card" href="/library/games"><strong>Games & FEN</strong><span>{games.length} imported games ready to annotate.</span></Link>
        <Link className="home-card" href="/library/lichess"><strong>Lichess link</strong><span>Import recent games and get opening-based study tips.</span></Link>
      </div>

      <div className="home-section">
        <h2>Annotated samples</h2>
        <div className="book-list">
          {samples.map((lesson) => (
            <Link key={lesson.summary.id} href={`/study/${lesson.summary.id}`} className="book-row">
              <strong>{lesson.summary.title}</strong>
              <span>{lesson.opening || lesson.summary.subtitle}</span>
            </Link>
          ))}
        </div>
      </div>

      <div className="home-section">
        <h2>Built-in lessons</h2>
        <div className="book-list">
          {builtinLessons.map((lesson) => (
            <Link key={lesson.summary.id} href={`/study/${lesson.summary.id}`} className="book-row">
              <strong>{lesson.summary.title}</strong>
              <span>{lesson.summary.subtitle}</span>
            </Link>
          ))}
        </div>
      </div>

      <div className="home-section">
        <h2>From your recent openings</h2>
        {recommendations.openings.length === 0 ? (
          <p className="library-intro">Sync Lichess games anytime to match what you play with lessons here. No account required on this site yet.</p>
        ) : (
          <div className="book-list">
            {recommendations.openings.map((item) => (
              <div key={item.opening} className="book-row">
                <strong>{item.opening}</strong>
                <span>{item.count} recent game{item.count === 1 ? '' : 's'}</span>
              </div>
            ))}
            {recommendations.matches.map((match) => (
              <Link key={`${match.opening}-${match.lessonId}`} href={`/study/${match.lessonId}`} className="book-row">
                <strong>Study: {match.title}</strong>
                <span>Suggested from {match.opening}</span>
              </Link>
            ))}
          </div>
        )}
        {lessons.length > 0 && (
          <>
            <h2>Your saved lessons</h2>
            <div className="book-list">
              {lessons.slice(0, 8).map((lesson) => (
                <Link key={lesson.id} href={`/study/${lesson.id}`} className="book-row">
                  <strong>{lesson.title}</strong>
                  <span>{lesson.subtitle || 'Saved study'}</span>
                </Link>
              ))}
            </div>
          </>
        )}
      </div>
    </AppShell>
  )
}
