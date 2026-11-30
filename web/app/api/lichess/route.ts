import { requireUser } from '@/lib/current-user'
import { getLichessLink, listImportedGames, recommendFromOpenings, saveLichessLink, syncLichessGames } from '@/lib/lichess/games'

export async function GET() {
  const user = await requireUser()
  const link = await getLichessLink(user.id)
  const games = await listImportedGames(user.id)
  const recommendations = await recommendFromOpenings(user.id)
  return Response.json({
    link: link ? { username: link.username, hasToken: Boolean(link.accessToken) } : null,
    games: games.slice(0, 40),
    recommendations,
  })
}

export async function POST(request: Request) {
  const user = await requireUser()
  const body = await request.json() as { username?: string; accessToken?: string; action?: string; max?: number }
  try {
    if (body.action === 'sync') {
      const result = await syncLichessGames(user.id, body.max ?? 20)
      const recommendations = await recommendFromOpenings(user.id)
      return Response.json({ ...result, recommendations })
    }
    if (!body.username) return Response.json({ error: 'Enter a Lichess username.' }, { status: 400 })
    const username = await saveLichessLink(user.id, body.username, body.accessToken)
    return Response.json({ username })
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : 'Lichess request failed.' }, { status: 400 })
  }
}
