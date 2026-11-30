import { Chess } from 'chess.js'
import { START_FEN } from './types'

export function validateFen(fen: string): string | null {
  const trimmed = fen.trim().replace(/\s+/g, ' ')
  try {
    const game = new Chess(trimmed)
    return game.fen()
  } catch {
    return null
  }
}

export function fenKey(fen: string): string {
  const valid = validateFen(fen)
  const parts = (valid ?? fen).split(' ')
  return parts.slice(0, 4).join(' ')
}

export function startPosition(): Chess {
  return new Chess(START_FEN)
}

export function materialScore(fen: string): number {
  const values: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
  const game = new Chess(validateFen(fen) ?? START_FEN)
  let white = 0
  let black = 0
  for (const row of game.board()) {
    for (const piece of row) {
      if (!piece) continue
      const value = values[piece.type] ?? 0
      if (piece.color === 'w') white += value
      else black += value
    }
  }
  return Math.max(-9.9, Math.min(9.9, (white - black) / 3))
}
