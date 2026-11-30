import { Chess, type Square as ChessSquare } from 'chess.js'
import type { EngineReport } from './types'
import { validateFen } from './fen'

export type Grade = 'correct' | 'incorrect' | 'illegal'

export function gradeMove(fen: string, san: string, solution: string[]): Grade {
  const game = new Chess(validateFen(fen) ?? fen)
  let played
  try {
    played = game.move(san)
  } catch {
    played = null
  }
  if (!played) return 'illegal'
  return played.san === solution[0] ? 'correct' : 'incorrect'
}

export function confirmTactic(fen: string, san: string): boolean {
  const valid = validateFen(fen)
  if (!valid) return false
  const game = new Chess(valid)
  let played
  try {
    played = game.move(san)
  } catch {
    played = null
  }
  if (!played) return false
  if (game.isCheckmate()) return true
  if (!game.isCheck()) return false
  const from = played.to as ChessSquare
  for (const row of game.board()) {
    for (const piece of row) {
      if (!piece || piece.color === played.color || piece.type === 'k') continue
      const hits = game.attackers(piece.square, played.color)
      if (hits.includes(from)) return true
    }
  }
  return false
}

export function tacticFromEngine(fen: string, report: EngineReport): { san: string } | null {
  if (!report.bestSan) return null
  if (!confirmTactic(fen, report.bestSan)) return null
  const game = new Chess(fen)
  let played
  try {
    played = game.move(report.bestSan)
  } catch {
    return null
  }
  if (!played) return null
  return { san: played.san }
}

/** Accept a legal engine best move as a practical plan solution (not only check/fork tactics). */
export function practicalFromEngine(fen: string, report: EngineReport): { san: string } | null {
  if (!report.bestSan) return null
  const valid = validateFen(fen)
  if (!valid) return null
  const game = new Chess(valid)
  let played
  try {
    played = game.move(report.bestSan)
  } catch {
    return null
  }
  if (!played) return null
  // Reject empty-engine noise: require a real move from a non-start position when no mate/cp signal.
  const parts = valid.split(' ')
  const fullmove = Number(parts[5] || '1')
  const hasSignal = report.mate != null || report.whiteCp != null
  if (!hasSignal && fullmove < 2) return null
  return { san: played.san }
}

