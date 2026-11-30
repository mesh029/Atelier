import { Chess } from 'chess.js'
import type { AnnotationColor, AnnotationSymbol, ArrowAnnotation, BoardSquare, SquareAnnotation } from '@/components/chess-board'
import type { CommentNote, PlayedMove } from '@/components/studio-panels'

export const sampleAnnotatedPgn = `[Event "Havana Match, Game 8"]
[Date "1901.??.??"]
[White "J. Corzo"]
[Black "Capablanca"]
[Result "*"]
[Opening "Vienna Gambit: Hamppe-Allgaier Gambit"]
[StudyName "Corzo–Capablanca · Havana 1901"]

1. e4 e5 2. Nc3 Nc6 { [%cal Gf2f3] } 3. f4 exf4 4. Nf3 { [%csl Gf4] } 4... g5 { [%csl Ge5][%cal Gd8g5,Gd2d4,Gd4e5,Gd4c5,Gd4d5,Gh2h4] } 5. h4 { [%csl Gh4,Gd1][%cal Gh7h6,Gh4g5,Gh6g5,Gh1h8,Gf8e7,Ge7g5,Gf7f6,Gf3e5,Gd1h5] } 5... g4 6. Ng5 h6 7. Nxf7 Kxf7 8. d4 d5 9. exd5 Qe7+ 10. Kf2 g3+ 11. Kg1 { The white king is only apparently in safety; Black now returns the piece to open the diagonal and create lasting mating threats. } 11... Nxd4! { [%cal Gd1d4,Ge7c5,Gc3b5,Gd4e2] } 12. Qxd4 Qc5 13. Ne2 Qb6! { An original and pleasing touch: Black threatens Bc5 and forces White to exchange queens. } { [%csl Gc1][%cal Gf8c5] } 14. Qxb6 axb6 *`

export type ImportedStudy = {
  title: string
  startFen: string
  moves: PlayedMove[]
  annotations: SquareAnnotation[]
  arrows: ArrowAnnotation[]
  comments: CommentNote[]
}

function annotationColor(code: string): AnnotationColor {
  if (code === 'B') return 'blue'
  if (code === 'R') return 'coral'
  return 'gold'
}

export function parseAnnotatedPgn(pgn: string): ImportedStudy {
  const game = new Chess()
  let normalizedPgn = pgn
  for (let pass = 0; pass < 10; pass += 1) {
    const merged = normalizedPgn.replace(/\{([^{}]*)\}\s*\{([^{}]*)\}/g, '{$1 $2}')
    if (merged === normalizedPgn) break
    normalizedPgn = merged
  }
  game.loadPgn(normalizedPgn, { strict: false })

  const headers = game.header()
  const startFen = headers.FEN || new Chess().fen()
  const history = game.history({ verbose: true })
  const moves: PlayedMove[] = history.map((move) => ({
    from: move.from as BoardSquare,
    to: move.to as BoardSquare,
    san: move.san,
    color: move.color,
  }))
  const positions = new Map<string, number>()
  const replay = new Chess(startFen)
  positions.set(replay.fen(), 0)
  history.forEach((move, index) => positions.set(move.after, index + 1))

  const annotations: SquareAnnotation[] = []
  const arrows: ArrowAnnotation[] = []
  const comments: CommentNote[] = []

  for (const entry of game.getComments()) {
    const ply = positions.get(entry.fen)
    if (ply === undefined) continue

    for (const [, payload] of entry.comment.matchAll(/\[%csl\s+([^\]]+)\]/gi)) {
      for (const [, colorCode, square] of payload.matchAll(/([GRYB])([a-h][1-8])/gi)) {
        annotations.push({ square: square as BoardSquare, color: annotationColor(colorCode.toUpperCase()), symbol: 'circle' as AnnotationSymbol, ply })
      }
    }

    for (const [, payload] of entry.comment.matchAll(/\[%cal\s+([^\]]+)\]/gi)) {
      for (const [, colorCode, from, to] of payload.matchAll(/([GRYB])([a-h][1-8])([a-h][1-8])/gi)) {
        arrows.push({ from: from as BoardSquare, to: to as BoardSquare, color: annotationColor(colorCode.toUpperCase()), ply })
      }
    }

    const text = entry.comment.replace(/\[%c(?:al|sl)\s+[^\]]*\]/gi, '').replace(/\s+/g, ' ').trim()
    if (text) comments.push({ square: null, text, ply })
  }

  return {
    title: headers.StudyName || headers.ChapterName || headers.Event || `${headers.White || 'White'} vs ${headers.Black || 'Black'}`,
    startFen,
    moves,
    annotations,
    arrows,
    comments,
  }
}
