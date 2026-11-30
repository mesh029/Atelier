import { requireUser } from '@/lib/current-user'
import { importFenPosition, importPgnGame } from '@/lib/lichess/games'

export async function POST(request: Request) {
  const user = await requireUser()
  const body = await request.json() as { pgn?: string; fen?: string; title?: string }
  try {
    if (body.pgn?.trim()) {
      const imported = await importPgnGame({ userId: user.id, pgn: body.pgn.trim(), source: 'pgn' })
      return Response.json(imported)
    }
    if (body.fen?.trim()) {
      const imported = await importFenPosition(user.id, body.fen.trim(), body.title || 'Custom position')
      return Response.json(imported)
    }
    return Response.json({ error: 'Paste a PGN or a FEN.' }, { status: 400 })
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : 'Import failed.' }, { status: 400 })
  }
}
