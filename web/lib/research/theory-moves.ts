import { Chess } from 'chess.js'
import type { EngineReport } from '@atelier/chess'
import type { ExplorerSummary } from '@/lib/research/sources'

const EARLY_RIM = /^(a3|a4|a5|a6|h3|h4|h5|h6)$/
const STRONG_OPENERS = new Set([
  'e4', 'd4', 'c4', 'Nf3', 'g3', 'b3', 'f4', 'Nc3',
  'e5', 'd5', 'c5', 'Nf6', 'g6', 'b6', 'Nc6', 'e6', 'd6', 'c6',
  'Bb5', 'Bc4', 'Be2', 'Bg5', 'Bb4', 'Bc5', 'Be7', 'Bg7', 'Bg4',
  'O-O', 'O-O-O', 'dxe5', 'dxe4', 'exd5', 'exd4', 'cxd4', 'cxd5',
])

function moveNumber(fen: string) {
  const part = fen.split(' ')[5]
  const value = Number(part)
  return Number.isFinite(value) && value > 0 ? value : 1
}

function gamesFor(move: { white: number; draws: number; black: number }) {
  return move.white + move.draws + move.black
}

/** True for early rim pawn lunges that are almost never serious opening moves. */
export function isEarlyRimPawn(san: string, fen: string) {
  return EARLY_RIM.test(san) && moveNumber(fen) <= 10
}

/**
 * Practical candidate SANs for coaching / explorer:
 * Lichess master database first, then engine best — never a dump of every legal move.
 */
export function buildTheoryMoves(
  fen: string,
  explorer: ExplorerSummary,
  engine: EngineReport,
  extra: string[] = [],
): string[] {
  let legal: Set<string>
  try {
    legal = new Set(new Chess(fen).moves())
  } catch {
    return []
  }

  const master = [...(explorer.moves ?? [])]
    .filter((move) => move.san && legal.has(move.san))
    .sort((a, b) => gamesFor(b) - gamesFor(a))
    .filter((move, index) => {
      // Keep a rare rim pawn only if masters actually play it often (e.g. real Anderssen traffic).
      if (!isEarlyRimPawn(move.san, fen)) return true
      return gamesFor(move) >= 80 && index < 3
    })
    .map((move) => move.san)

  const best = engine.bestSan && legal.has(engine.bestSan) ? [engine.bestSan] : []

  if (master.length) {
    const extras = extra.filter((san) => legal.has(san) && (master.includes(san) || best.includes(san)))
    return [...new Set([...master, ...best, ...extras])].slice(0, 8)
  }

  // Sparse database (rare positions): engine + developing moves only — never random rim pawns.
  const developing = principledLegalMoves(fen, legal)
  const extras = extra.filter((san) => legal.has(san) && !isEarlyRimPawn(san, fen) && (best.includes(san) || developing.includes(san)))
  return [...new Set([...best, ...developing, ...extras])].slice(0, 6)
}

function principledLegalMoves(fen: string, legal: Set<string>): string[] {
  let moves: ReturnType<Chess['moves']>
  try {
    moves = new Chess(fen).moves({ verbose: true })
  } catch {
    return []
  }

  return moves
    .map((move) => {
      let score = 0
      if (STRONG_OPENERS.has(move.san)) score += 8
      if (move.captured) score += 4
      if (move.piece === 'n' || move.piece === 'b') score += 3
      if (move.san.startsWith('O-')) score += 6
      if (['d4', 'e4', 'd5', 'e5', 'c4', 'c5'].includes(move.to)) score += 3
      if (isEarlyRimPawn(move.san, fen)) score -= 20
      if (!legal.has(move.san)) score = -100
      return { san: move.san, score }
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map((item) => item.san)
}
