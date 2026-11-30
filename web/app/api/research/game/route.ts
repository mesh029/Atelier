import { treeFromPgn, rekeyTree } from '@atelier/chess'

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get('id')?.trim()
  if (!id || !/^[a-zA-Z0-9]{6,12}$/.test(id)) {
    return Response.json({ error: 'Missing or invalid game id.' }, { status: 400 })
  }

  const response = await fetch(`https://lichess.org/game/export/${id}?literals=true&clocks=false&evals=false`, {
    headers: { Accept: 'application/x-chess-pgn', 'User-Agent': 'AtelierChess/0.1 (study)' },
  })
  if (!response.ok) {
    return Response.json({ error: 'Could not load that master game.' }, { status: 502 })
  }

  const pgn = await response.text()
  if (!pgn.trim()) return Response.json({ error: 'Empty game export.' }, { status: 502 })

  try {
    const tree = rekeyTree(treeFromPgn(pgn))
    const white = /\[White "([^"]+)"\]/.exec(pgn)?.[1] ?? 'White'
    const black = /\[Black "([^"]+)"\]/.exec(pgn)?.[1] ?? 'Black'
    const year = /\[Date "(\d{4})/.exec(pgn)?.[1] ?? null
    return Response.json({
      id,
      pgn,
      tree,
      white,
      black,
      year,
      label: `${white} vs ${black}${year ? ` (${year})` : ''}`,
      url: `https://lichess.org/${id}`,
    })
  } catch {
    return Response.json({ error: 'Could not parse that master game.' }, { status: 502 })
  }
}
