import { Chess } from 'chess.js'
import { fenKey, practicalFromEngine, tacticFromEngine, validateFen, type EngineReport } from '@atelier/chess'

export type ExplorerSummary = {
  opening: string | null
  eco: string | null
  white: number
  draws: number
  black: number
  moves: { san: string; white: number; draws: number; black: number }[]
  games: { id: string | null; white: string; black: string; year: number | null; winner: string | null; san: string | null }[]
}

const emptyExplorer: ExplorerSummary = { opening: null, eco: null, white: 0, draws: 0, black: 0, moves: [], games: [] }

function sanFromUci(fen: string, uci: string) {
  if (!uci || uci === '(none)' || uci.length < 4) return null
  const valid = validateFen(fen)
  if (!valid) return null
  const game = new Chess(valid)
  try {
    const move = game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' })
    return move?.san ?? null
  } catch {
    return null
  }
}

export async function fetchExplorer(fen: string): Promise<ExplorerSummary> {
  const response = await fetch(`https://explorer.lichess.ovh/masters?fen=${encodeURIComponent(fen)}&moves=8&topGames=5`, {
    headers: { Accept: 'application/json', 'User-Agent': 'AtelierChess/0.1 (study)' },
  })
  if (!response.ok) return emptyExplorer
  const body = await response.json() as {
    white?: number
    draws?: number
    black?: number
    opening?: { eco?: string; name?: string } | null
    moves?: { san?: string; white?: number; draws?: number; black?: number }[]
    topGames?: { id?: string; uci?: string; winner?: string; white?: { name?: string }; black?: { name?: string }; year?: number }[]
  }
  return {
    opening: body.opening?.name ?? null,
    eco: body.opening?.eco ?? null,
    white: body.white ?? 0,
    draws: body.draws ?? 0,
    black: body.black ?? 0,
    moves: (body.moves ?? []).slice(0, 8).map((move) => ({
      san: move.san ?? '',
      white: move.white ?? 0,
      draws: move.draws ?? 0,
      black: move.black ?? 0,
    })).filter((move) => move.san),
    games: (body.topGames ?? []).slice(0, 5).map((game) => ({
      id: game.id ?? null,
      white: game.white?.name ?? 'White',
      black: game.black?.name ?? 'Black',
      year: game.year ?? null,
      winner: game.winner ?? null,
      san: game.uci ? sanFromUci(fen, game.uci) : null,
    })),
  }
}

async function stockfish(fen: string): Promise<EngineReport | null> {
  const { spawn } = await import('node:child_process')
  return new Promise((resolve) => {
    const child = spawn('stockfish', [], { stdio: ['pipe', 'pipe', 'ignore'] })
    let settled = false
    let whiteCp: number | null = null
    let mate: number | null = null
    const side = fen.split(' ')[1] === 'b' ? 'b' : 'w'
    const finish = (report: EngineReport | null) => {
      if (settled) return
      settled = true
      child.kill()
      resolve(report)
    }
    const timer = setTimeout(() => finish(null), 8000)
    child.on('error', () => { clearTimeout(timer); finish(null) })
    child.stdout.on('data', (chunk: Buffer) => {
      for (const line of chunk.toString().split('\n')) {
        if (line.startsWith('info ') && line.includes(' depth ')) {
          const cp = /score cp (-?\d+)/.exec(line)
          const mateScore = /score mate (-?\d+)/.exec(line)
          if (cp) whiteCp = side === 'b' ? -Number(cp[1]) : Number(cp[1])
          if (mateScore) {
            const value = Number(mateScore[1])
            mate = side === 'b' ? -value : value
          }
        }
        if (line.startsWith('bestmove')) {
          clearTimeout(timer)
          const san = sanFromUci(fen, line.split(' ')[1] ?? '')
          finish(san ? { bestSan: san, whiteCp, mate, source: 'stockfish' } : null)
        }
      }
    })
    child.stdin.write('uci\nisready\n')
    child.stdin.write(`position fen ${fen}\n`)
    child.stdin.write('go depth 12\n')
  })
}

async function cloudEval(fen: string): Promise<EngineReport | null> {
  const response = await fetch(`https://lichess.org/api/cloud-eval?fen=${encodeURIComponent(fen)}&multiPv=1`, {
    headers: { Accept: 'application/json', 'User-Agent': 'AtelierChess/0.1 (study)' },
  })
  if (!response.ok) return null
  const body = await response.json() as { pvs?: { cp?: number; mate?: number; moves?: string }[] }
  const pv = body.pvs?.[0]
  if (!pv?.moves) return null
  const san = sanFromUci(fen, pv.moves.split(' ')[0] ?? '')
  if (!san) return null
  return { bestSan: san, whiteCp: pv.cp ?? null, mate: pv.mate ?? null, source: 'lichess' }
}

export async function evaluateFen(fen: string): Promise<EngineReport> {
  const valid = validateFen(fen)
  if (!valid) return { bestSan: null, whiteCp: null, mate: null, source: 'none' }
  const local = await stockfish(valid).catch(() => null)
  if (local?.bestSan) return local
  const cloud = await cloudEval(valid).catch(() => null)
  if (cloud?.bestSan) return cloud
  return { bestSan: null, whiteCp: null, mate: null, source: 'none' }
}

export async function verifiedTactic(fen: string) {
  const report = await evaluateFen(fen)
  const tactic = tacticFromEngine(fen, report)
  return { report, tactic }
}

export function cacheIdentity(fen: string) {
  return fenKey(fen)
}

export async function verifiedPractical(fen: string) {
  const report = await evaluateFen(fen)
  const move = practicalFromEngine(fen, report)
  return { report, move }
}

