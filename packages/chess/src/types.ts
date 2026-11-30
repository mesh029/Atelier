export type Square =
  | 'a1' | 'b1' | 'c1' | 'd1' | 'e1' | 'f1' | 'g1' | 'h1'
  | 'a2' | 'b2' | 'c2' | 'd2' | 'e2' | 'f2' | 'g2' | 'h2'
  | 'a3' | 'b3' | 'c3' | 'd3' | 'e3' | 'f3' | 'g3' | 'h3'
  | 'a4' | 'b4' | 'c4' | 'd4' | 'e4' | 'f4' | 'g4' | 'h4'
  | 'a5' | 'b5' | 'c5' | 'd5' | 'e5' | 'f5' | 'g5' | 'h5'
  | 'a6' | 'b6' | 'c6' | 'd6' | 'e6' | 'f6' | 'g6' | 'h6'
  | 'a7' | 'b7' | 'c7' | 'd7' | 'e7' | 'f7' | 'g7' | 'h7'
  | 'a8' | 'b8' | 'c8' | 'd8' | 'e8' | 'f8' | 'g8' | 'h8'

export type AnnotationColor = 'gold' | 'blue' | 'coral'
export type AnnotationSymbol = 'circle' | 'good' | 'question' | 'x'
/** Color palette for piece fills. */
export type PieceTheme = 'classic' | 'porcelain' | 'sage' | 'neo' | 'ink' | 'walnut'
/** Silhouette / set style for pieces. */
export type PieceStyle = 'staunton' | 'merida' | 'spatial' | 'alpha' | 'fantasy' | 'letter'
export type BoardTheme = 'meadow' | 'ocean' | 'clay' | 'midnight' | 'sand'

export type ArrowMark = { from: Square; to: Square; color: AnnotationColor }
export type SquareMark = { square: Square; color: AnnotationColor; symbol: AnnotationSymbol }
export type SquareNote = { square: Square | null; text: string }

export type StudyNode = {
  id: string
  parentId: string | null
  san: string | null
  from: Square | null
  to: Square | null
  fen: string
  isMainline: boolean
  comment: string
  arrows: ArrowMark[]
  marks: SquareMark[]
  notes: SquareNote[]
  childIds: string[]
}

export type StudyTree = {
  id: string
  title: string
  subtitle: string
  rootId: string
  nodes: Record<string, StudyNode>
}

export type LessonSummary = {
  id: string
  title: string
  subtitle: string
  copy: string
  takeaway: string
  origin: 'builtin' | 'saved'
}

export type PuzzleSpec = {
  id: string
  fen: string
  prompt: string
  solution: string[]
  origin: 'authored' | 'generated'
  opening?: string
  phase?: 'middlegame' | 'endgame'
  sourceGame?: string
  sourceLessonId?: string | null
  planWhy?: string
}

export type EngineReport = {
  bestSan: string | null
  whiteCp: number | null
  mate: number | null
  source: 'stockfish' | 'lichess' | 'none'
}

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

export function isSquare(value: string): value is Square {
  return /^[a-h][1-8]$/.test(value)
}
