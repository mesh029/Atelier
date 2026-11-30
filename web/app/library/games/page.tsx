import Link from 'next/link'
import { requireUser } from '@/lib/current-user'
import { AppShell } from '@/components/app-shell'
import { GameImport } from '@/components/game-import'
import { listImportedGames } from '@/lib/lichess/games'

export default async function GamesPage() {
  const user = await requireUser()
  const games = await listImportedGames(user.id).catch(() => [])

  return (
    <AppShell
      active="/library/games"
      title="Games & positions"
      intro="Upload a PGN (including Lichess study exports) or drop a FEN. Each import becomes a lesson you can annotate and mark complete."
    >
      <GameImport />
      <h2>Imported games</h2>
      <div className="book-list">
        {games.length === 0 && <p className="move-empty">No imported games yet.</p>}
        {games.map((game) => (
          <Link key={game.id} href={game.lessonId ? `/study/${game.lessonId}` : '/library/games'} className="book-row">
            <strong>{game.title}</strong>
            <span>{[game.source, game.opening, game.eco].filter(Boolean).join(' · ')}</span>
          </Link>
        ))}
      </div>
    </AppShell>
  )
}
