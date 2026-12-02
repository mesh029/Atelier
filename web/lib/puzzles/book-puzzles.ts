import { Chess } from 'chess.js'
import { getReassessExamples, type ReassessExample } from '@/lib/books/reassess-examples'
import { TOURNAMENT_EXAMPLES, type TournamentExample } from '@/lib/books/tournament-examples'
import { CURATED_MCO } from '@/lib/books/curated-essentials'
import type { PuzzleSpec } from '@atelier/chess'

export type BookPuzzleSource = 'reassess' | 'mco' | 'tournament'

type AnnotatedExample = {
  title: string
  subtitle: string
  copy: string
  takeaway: string
  fen: string
  rootComment: string
  steps: { san: string; comment?: string }[]
  branches?: { san: string; comment?: string }[][]
}

export type BookPuzzle = PuzzleSpec & {
  source: BookPuzzleSource
  chapterTitle: string
  chapterSubtitle: string
  theme: string
  /** Progressive hints from the chapter — never dump the solution SAN first. */
  hints: [string, string, string]
  /** Optional square to highlight on the last hint. */
  hintSquare?: string | null
  sideToMove: 'w' | 'b'
}

function fenAfter(startFen: string, sans: string[]) {
  const game = new Chess(startFen)
  for (const san of sans) {
    const played = game.move(san)
    if (!played) return null
  }
  return game.fen()
}

function sideOf(fen: string): 'w' | 'b' {
  return fen.includes(' w ') ? 'w' : 'b'
}

function slug(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48)
}

function puzzleFrom(
  opts: {
    id: string
    fen: string
    solution: string
    prompt: string
    source: BookPuzzleSource
    chapterTitle: string
    chapterSubtitle: string
    theme: string
    hints: [string, string, string]
    hintSquare?: string | null
    opening?: string
    planWhy?: string
    phase?: 'middlegame' | 'endgame'
  },
): BookPuzzle | null {
  try {
    const game = new Chess(opts.fen)
    if (!game.move(opts.solution)) return null
  } catch {
    return null
  }
  const fullmove = Number(opts.fen.split(' ')[5] || '1')
  const phase = opts.phase || (fullmove >= 20 ? 'endgame' : 'middlegame')
  return {
    id: opts.id,
    fen: opts.fen,
    prompt: opts.prompt,
    solution: [opts.solution],
    origin: 'authored',
    opening: opts.opening,
    phase,
    sourceGame: opts.chapterTitle,
    sourceLessonId: null,
    planWhy: opts.planWhy || opts.hints[1],
    source: opts.source,
    chapterTitle: opts.chapterTitle,
    chapterSubtitle: opts.chapterSubtitle,
    theme: opts.theme,
    hints: opts.hints,
    hintSquare: opts.hintSquare ?? null,
    sideToMove: sideOf(opts.fen),
  }
}

function themeFromTitle(title: string) {
  if (/bishop|knight|minor/i.test(title)) return 'Minor pieces'
  if (/pawn|isolani|passer/i.test(title)) return 'Pawn structure'
  if (/space|annex/i.test(title)) return 'Space'
  if (/material|greed/i.test(title)) return 'Material'
  if (/file|hole|square/i.test(title)) return 'Files & squares'
  if (/development|outnumber/i.test(title)) return 'Development'
  if (/initiative/i.test(title)) return 'Initiative'
  if (/king safety|feel for the king|central king/i.test(title)) return 'King safety'
  if (/static|dynamic|isolani/i.test(title)) return 'Statics vs dynamics'
  if (/planning|dark-square|imbalance|orange|assessing a position/i.test(title)) return 'Planning'
  if (/classic|new ideas|analys/i.test(title)) return 'Method'
  if (/najdorf|spanish|ruy|nimzo|qgd|sicilian/i.test(title)) return 'Opening'
  return 'Imbalances'
}

function catalogTarget(source: BookPuzzleSource) {
  // MCO: 10+ per opening (aim for ≥5 middlegame). Reassess / Tournament: ≥7.
  if (source === 'mco') return 10
  return 7
}

function promptForMoment(index: number, theme: string, title: string, fullmove: number) {
  const short = title.split('—')[0]?.trim() || theme
  if (index === 0) return `${short}: find the key move.`
  if (fullmove >= 12) return `Middlegame test — convert the ${theme.toLowerCase()} idea.`
  if (fullmove >= 8) return `Keep the plan going — what is the practical punch?`
  if (index === 1) return `Follow-up — stay with the ${theme.toLowerCase()} idea.`
  return `Checkpoint ${index + 1} from ${short}.`
}

function isMiddlegameMoment(fullmove: number) {
  return fullmove >= 8
}

/**
 * Harvest unique decision points along the annotated line (both colours).
 * Targets: MCO 10 with ≥5 middlegame (move 8+); Reassess/Tournament ≥7.
 */
function puzzlesFromAnnotated(example: AnnotatedExample, source: BookPuzzleSource): BookPuzzle[] {
  const steps = example.steps
  if (steps.length < 1) return []
  const theme = themeFromTitle(example.title)
  const baseId = `book:${source}:${slug(example.title)}`
  const target = catalogTarget(source)
  const minMg = source === 'mco' ? 5 : 0
  const out: BookPuzzle[] = []
  const seen = new Set<string>()
  const startSide = sideOf(example.fen)
  const openingLabel = example.title.split('—')[0]?.trim()

  const push = (opts: Parameters<typeof puzzleFrom>[0] & { phase?: 'middlegame' | 'endgame' }) => {
    const built = puzzleFrom(opts)
    if (!built) return false
    const key = `${built.fen}|${built.solution[0]}`
    if (seen.has(key)) return false
    seen.add(key)
    if (opts.phase) built.phase = opts.phase
    out.push(built)
    return true
  }

  type Cand = {
    idx: number
    fen: string
    step: { san: string; comment?: string }
    fullmove: number
    commented: boolean
    sameSide: boolean
  }
  const candidates: Cand[] = []
  for (let idx = 0; idx < steps.length; idx += 1) {
    const prefix = steps.slice(0, idx).map((s) => s.san)
    const fen = idx === 0 ? example.fen : fenAfter(example.fen, prefix)
    if (!fen) break
    const step = steps[idx]!
    const fullmove = Number(fen.split(' ')[5] || '1')
    candidates.push({
      idx,
      fen,
      step,
      fullmove,
      commented: Boolean(step.comment?.trim()),
      sameSide: sideOf(fen) === startSide,
    })
  }

  // Also walk the first annotated branch for extra unique moments when the main line is short.
  if (example.branches?.[0]?.length) {
    const branch = example.branches[0]
    for (let idx = 0; idx < branch.length; idx += 1) {
      const prefix = branch.slice(0, idx).map((s) => s.san)
      const fen = idx === 0 ? example.fen : fenAfter(example.fen, prefix)
      if (!fen) break
      const step = branch[idx]!
      const fullmove = Number(fen.split(' ')[5] || '1')
      candidates.push({
        idx: 1000 + idx,
        fen,
        step,
        fullmove,
        commented: Boolean(step.comment?.trim()),
        sameSide: sideOf(fen) === startSide,
      })
    }
  }

  const rank = (a: Cand, b: Cand) => {
    const aMg = isMiddlegameMoment(a.fullmove) ? 1 : 0
    const bMg = isMiddlegameMoment(b.fullmove) ? 1 : 0
    if (aMg !== bMg) return bMg - aMg
    if (a.commented !== b.commented) return Number(b.commented) - Number(a.commented)
    if (a.sameSide !== b.sameSide) return Number(b.sameSide) - Number(a.sameSide)
    return a.idx - b.idx
  }

  const addCand = (cand: Cand) => {
    const phase = cand.fullmove >= 20 ? 'endgame' as const : 'middlegame' as const
    const sideTag = sideOf(cand.fen) === 'w' ? 'White' : 'Black'
    return push({
      id: `${baseId}:${out.length + 1}`,
      fen: cand.fen,
      solution: cand.step.san,
      prompt: isMiddlegameMoment(cand.fullmove)
        ? `Middlegame · ${sideTag} to move — convert the ${theme.toLowerCase()} idea.`
        : promptForMoment(out.length, theme, example.title, cand.fullmove),
      source,
      chapterTitle: example.title,
      chapterSubtitle: example.subtitle,
      theme,
      hints: [
        isMiddlegameMoment(cand.fullmove)
          ? `Middlegame lens: ${example.copy.slice(0, 140)}`
          : example.rootComment.slice(0, 160),
        example.takeaway,
        cand.step.comment?.trim() || `Find the practical ${sideTag.toLowerCase()} move that fits the chapter.`,
      ],
      planWhy: example.takeaway,
      opening: openingLabel,
      phase,
    })
  }

  // 1) Lock middlegame coverage first (MCO needs ≥5).
  const mgPool = [...candidates].filter((c) => isMiddlegameMoment(c.fullmove)).sort(rank)
  for (const cand of mgPool) {
    if (out.filter((p) => isMiddlegameMoment(Number(p.fen.split(' ')[5] || '1'))).length >= Math.max(minMg, Math.ceil(target / 2))) break
    addCand(cand)
  }

  // 2) Always keep the chapter-start idea if still room.
  const first = candidates[0]
  if (first && out.length < target) addCand(first)

  // 3) Fill remaining slots with best leftover moments.
  const rest = [...candidates].sort(rank)
  for (const cand of rest) {
    if (out.length >= target) break
    addCand(cand)
  }

  // 4) If still short on MG for MCO, keep adding MG even past soft early picks (cap 14).
  if (source === 'mco') {
    const hardCap = Math.max(target, 14)
    for (const cand of mgPool) {
      const mgCount = out.filter((p) => isMiddlegameMoment(Number(p.fen.split(' ')[5] || '1'))).length
      if (mgCount >= minMg && out.length >= target) break
      if (out.length >= hardCap) break
      addCand(cand)
    }
  }

  // Prefer a set that hits target with as many MG as possible.
  if (source === 'mco' && out.length > target) {
    const mg = out.filter((p) => isMiddlegameMoment(Number(p.fen.split(' ')[5] || '1')))
    const early = out.filter((p) => !isMiddlegameMoment(Number(p.fen.split(' ')[5] || '1')))
    const keptMg = mg.slice(0, Math.max(minMg, target - Math.min(early.length, target - minMg)))
    const keptEarly = early.slice(0, Math.max(0, target - keptMg.length))
    return [...keptEarly, ...keptMg].slice(0, target)
  }

  return out.slice(0, target)
}

function puzzlesFromReassess(example: ReassessExample): BookPuzzle[] {
  return puzzlesFromAnnotated(example, 'reassess')
}

function puzzlesFromTournament(example: TournamentExample): BookPuzzle[] {
  return puzzlesFromAnnotated(example, 'tournament')
}

function puzzlesFromCuratedMco(): BookPuzzle[] {
  return CURATED_MCO.flatMap((example) => puzzlesFromAnnotated(example, 'mco'))
}

/**
 * MCO repertoire lines → 10 solvable quizzes each (≥5 middlegame when the line is long enough).
 * Built at load time with chess.js so every FEN/solution pair stays legal.
 */
const MCO_OPENING_LINES: Array<{ opening: string; chapterTitle: string; theme: string; moves: string[] }> = [
  { opening: 'Bird Opening', chapterTitle: 'Bird Opening repertoire (MCO-15)', theme: 'Bird kingside space', moves: ['f4', 'd5', 'Nf3', 'Nf6', 'e3', 'c5', 'b3', 'Nc6', 'Bb5', 'Bd7', 'Bb2', 'e6', 'O-O', 'Be7', 'd3', 'O-O', 'Nbd2', 'a6', 'Bxc6', 'Bxc6', 'Ne5', 'Be8', 'Qe1', 'Nd7', 'Qh4'] },
  { opening: 'London System', chapterTitle: 'London System repertoire (MCO Queen’s Pawn family)', theme: 'London solid shell', moves: ['d4', 'd5', 'Nf3', 'Nf6', 'Bf4', 'c5', 'e3', 'Nc6', 'c3', 'Qb6', 'Qb3', 'c4', 'Qc2', 'Bf5', 'Qc1', 'e6', 'Nbd2', 'Be7', 'Be2', 'O-O', 'O-O', 'h6', 'h3', 'Rfc8', 'Ne5'] },
  { opening: 'Italian Game', chapterTitle: 'Italian Game repertoire (MCO-15)', theme: 'Italian centre', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'd6', 'O-O', 'O-O', 'Nbd2', 'a6', 'Bb3', 'Ba7', 'Re1', 'h6', 'Nf1', 'Be6', 'Ng3', 'Bxb3', 'axb3'] },
  { opening: "Queen's Gambit", chapterTitle: "Queen's Gambit repertoire (MCO-15)", theme: "Queen's Gambit", moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7', 'e3', 'O-O', 'Nf3', 'Nbd7', 'Bd3', 'c6', 'O-O', 'dxc4', 'Bxc4', 'Nd5', 'Bxe7', 'Qxe7', 'Rc1', 'Nxc3', 'Rxc3', 'e5'] },
  { opening: "King's Indian Defense", chapterTitle: "King's Indian Defense repertoire (MCO-15)", theme: "King's Indian", moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6', 'Nf3', 'O-O', 'Be2', 'e5', 'O-O', 'Nc6', 'd5', 'Ne7', 'Ne1', 'Nd7', 'Be3', 'f5', 'f3', 'f4', 'Bf2'] },
  { opening: 'Scotch Game', chapterTitle: 'Scotch Game repertoire (MCO-15)', theme: 'Scotch centre', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'exd4', 'Nxd4', 'Nf6', 'Nxc6', 'bxc6', 'e5', 'Qe7', 'Qe2', 'Nd5', 'c4', 'Ba6', 'b3', 'O-O-O', 'g3', 'g6', 'Bg2', 'Bg7'] },
  { opening: 'Petroff Defense', chapterTitle: 'Petroff Defense repertoire (MCO-15)', theme: 'Petroff solidity', moves: ['e4', 'e5', 'Nf3', 'Nf6', 'Nxe5', 'd6', 'Nf3', 'Nxe4', 'd4', 'd5', 'Bd3', 'Bd6', 'O-O', 'O-O', 'c4', 'c6', 'cxd5', 'cxd5', 'Nc3', 'Nc6', 'Re1'] },
  { opening: 'Caro-Kann Defense', chapterTitle: 'Caro-Kann Defense repertoire (MCO-15)', theme: 'Caro-Kann', moves: ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Bf5', 'Ng3', 'Bg6', 'h4', 'h6', 'Nf3', 'Nd7', 'h5', 'Bh7', 'Bd3', 'Bxd3', 'Qxd3', 'e6', 'Bd2', 'Ngf6', 'O-O-O'] },
  { opening: 'French Defense', chapterTitle: 'French Defense repertoire (MCO-15)', theme: 'French Defense', moves: ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Bb4', 'e5', 'c5', 'a3', 'Bxc3+', 'bxc3', 'Ne7', 'Qg4', 'O-O', 'Bd3', 'Nbc6', 'Nf3', 'f5', 'exf6', 'Rxf6', 'Bg5', 'Rf7'] },
  { opening: 'Scandinavian Defense', chapterTitle: 'Scandinavian Defense repertoire (MCO-15)', theme: 'Scandinavian', moves: ['e4', 'd5', 'exd5', 'Qxd5', 'Nc3', 'Qa5', 'd4', 'Nf6', 'Nf3', 'Bg4', 'h3', 'Bh5', 'g4', 'Bg6', 'Ne5', 'e6', 'Bg2', 'c6', 'O-O', 'Nbd7', 'Re1'] },
  { opening: 'Slav Defense', chapterTitle: 'Slav Defense repertoire (MCO-15)', theme: 'Slav Defense', moves: ['d4', 'd5', 'c4', 'c6', 'Nf3', 'Nf6', 'Nc3', 'dxc4', 'a4', 'Bf5', 'e3', 'e6', 'Bxc4', 'Bb4', 'O-O', 'O-O', 'Qe2', 'Nbd7', 'e4', 'Bg6', 'Rd1'] },
  { opening: 'Catalan Opening', chapterTitle: 'Catalan Opening repertoire (MCO-15)', theme: 'Catalan', moves: ['d4', 'Nf6', 'c4', 'e6', 'g3', 'd5', 'Bg2', 'Be7', 'Nf3', 'O-O', 'O-O', 'dxc4', 'Qc2', 'a6', 'a4', 'Nc6', 'Qxc4', 'Qd5', 'Qd3', 'Rd8', 'Nc3'] },
  { opening: 'English Opening', chapterTitle: 'English Opening repertoire (MCO-15)', theme: 'English Opening', moves: ['c4', 'e5', 'Nc3', 'Nf6', 'Nf3', 'Nc6', 'g3', 'Bb4', 'Bg2', 'O-O', 'O-O', 'e4', 'Ne1', 'Bxc3', 'dxc3', 'd6', 'Nc2', 'Be6', 'Ne3', 'Qd7', 'Qc2'] },
  { opening: 'Réti Opening', chapterTitle: 'Réti Opening repertoire (MCO-15)', theme: 'Réti Opening', moves: ['Nf3', 'd5', 'c4', 'e6', 'g3', 'Nf6', 'Bg2', 'Be7', 'O-O', 'O-O', 'b3', 'c5', 'Bb2', 'Nc6', 'e3', 'b6', 'Qe2', 'Bb7', 'Rd1', 'Qc7', 'Nc3'] },
  { opening: 'Benoni Defense', chapterTitle: 'Benoni Defense repertoire (MCO-15)', theme: 'Benoni', moves: ['d4', 'Nf6', 'c4', 'c5', 'd5', 'e6', 'Nc3', 'exd5', 'cxd5', 'd6', 'e4', 'g6', 'Nf3', 'Bg7', 'Be2', 'O-O', 'O-O', 'Re8', 'Nd2', 'Nbd7', 'a4', 'Ne5'] },
  { opening: 'Semi-Slav Defense', chapterTitle: 'Semi-Slav Defense repertoire (MCO-15)', theme: 'Semi-Slav', moves: ['d4', 'd5', 'c4', 'c6', 'Nf3', 'Nf6', 'Nc3', 'e6', 'e3', 'Nbd7', 'Bd3', 'dxc4', 'Bxc4', 'b5', 'Bd3', 'a6', 'e4', 'c5', 'e5', 'cxd4', 'Nxb5'] },
  { opening: "Queen's Indian Defense", chapterTitle: "Queen's Indian Defense repertoire (MCO-15)", theme: "Queen's Indian", moves: ['d4', 'Nf6', 'c4', 'e6', 'Nf3', 'b6', 'g3', 'Ba6', 'b3', 'Bb4+', 'Bd2', 'Be7', 'Bg2', 'c6', 'O-O', 'd5', 'Qc2', 'Nbd7', 'Rd1', 'O-O', 'Bf4'] },
  { opening: 'Grünfeld Defense', chapterTitle: 'Grünfeld Defense repertoire (MCO-15)', theme: 'Grünfeld', moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'd5', 'cxd5', 'Nxd5', 'e4', 'Nxc3', 'bxc3', 'Bg7', 'Nf3', 'c5', 'Rb1', 'O-O', 'Be2', 'cxd4', 'cxd4', 'Nc6', 'd5'] },
  { opening: 'Ruy Lopez', chapterTitle: 'Ruy Lopez repertoire (MCO-15)', theme: 'Ruy Lopez', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7', 'Re1', 'b5', 'Bb3', 'd6', 'c3', 'O-O', 'h3', 'Na5', 'Bc2', 'c5', 'd4'] },
  { opening: 'Sicilian Defense', chapterTitle: 'Sicilian Defense repertoire (MCO-15)', theme: 'Sicilian Defense', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6', 'Be3', 'e5', 'Nb3', 'Be6', 'f3', 'Be7', 'Qd2', 'O-O', 'O-O-O', 'b5', 'g4', 'Nbd7'] },
  { opening: 'Nimzo-Indian Defense', chapterTitle: 'Nimzo-Indian Defense repertoire (MCO-15)', theme: 'Nimzo-Indian', moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4', 'e3', 'O-O', 'Bd3', 'c5', 'Nf3', 'd5', 'O-O', 'dxc4', 'Bxc4', 'Nc6', 'a3', 'Bxc3', 'bxc3', 'Qc7'] },
]

function momentsFromLine(moves: string[], theme: string, opening: string) {
  const game = new Chess()
  const all: { fen: string; solution: string; fullmove: number }[] = []
  for (const san of moves) {
    const fen = game.fen()
    const fullmove = Number(fen.split(' ')[5] || '1')
    let played
    try {
      played = game.move(san)
    } catch {
      played = null
    }
    if (!played) break
    all.push({ fen, solution: played.san, fullmove })
  }
  const mg = all.filter((m) => m.fullmove >= 8)
  const early = all.filter((m) => m.fullmove < 8)
  const chosen = [...early.slice(0, 5), ...mg.slice(0, 5)]
  for (const m of all) {
    if (chosen.length >= 10) break
    if (!chosen.includes(m)) chosen.push(m)
  }
  while (chosen.filter((m) => m.fullmove >= 8).length < 5) {
    const extra = mg.find((m) => !chosen.includes(m))
    if (!extra) break
    chosen.push(extra)
  }
  return chosen.slice(0, 10).map((m) => {
    const side = m.fen.includes(' w ') ? 'White' : 'Black'
    const isMg = m.fullmove >= 8
    return {
      fen: m.fen,
      solution: m.solution,
      prompt: isMg
        ? `Middlegame · ${side} to move — keep the ${theme} plan.`
        : `${opening}: find the key move.`,
      hints: [
        isMg ? `Middlegame lens for the ${theme}.` : `Stay with the ${opening} idea.`,
        `Practical ${theme} plan from MCO.`,
        m.solution,
      ] as [string, string, string],
    }
  })
}

function buildMcoPuzzles(): BookPuzzle[] {
  const out: BookPuzzle[] = []
  for (const line of MCO_OPENING_LINES) {
    momentsFromLine(line.moves, line.theme, line.opening).forEach((spec, index) => {
      const built = puzzleFrom({
        id: `book:mco:${slug(line.opening)}:${index + 1}`,
        fen: spec.fen,
        solution: spec.solution,
        prompt: spec.prompt,
        source: 'mco',
        chapterTitle: line.chapterTitle,
        chapterSubtitle: 'Modern Chess Openings',
        theme: line.theme,
        hints: spec.hints,
        opening: line.opening,
        planWhy: spec.hints[1],
      })
      if (built) out.push(built)
    })
  }
  return out
}

let cached: BookPuzzle[] | null = null

export function allBookPuzzles(): BookPuzzle[] {
  if (cached) return cached
  const reassess = getReassessExamples().flatMap(puzzlesFromReassess)
  const tournament = TOURNAMENT_EXAMPLES.flatMap(puzzlesFromTournament)
  const curatedMco = puzzlesFromCuratedMco()
  const packMco = buildMcoPuzzles()
  // Prefer curated depth chapters; keep opening packs whose opening label is not already covered.
  const curatedKeys = new Set(
    curatedMco.map((p) => (p.opening || p.chapterTitle.split('—')[0] || '').toLowerCase().trim()),
  )
  // Keep pack openings that are not already represented by a curated chapter key.
  const packKeep = packMco.filter((p) => {
    const opening = (p.opening || '').toLowerCase().trim()
    if (!opening) return true
    if (curatedKeys.has(opening)) return false
    // Allow "Queen's Gambit" even when "Queen's Gambit Declined — Orthodox" exists.
    return ![...curatedKeys].some((key) => key === opening || key.startsWith(`${opening} —`))
  })
  cached = [...reassess, ...tournament, ...curatedMco, ...packKeep]
  return cached
}

const OPENING_ALIASES: Array<{ match: RegExp; opening: string }> = [
  { match: /\bbird\b|from'?s?\s+gambit/i, opening: 'Bird Opening' },
  { match: /\blondon\b/i, opening: 'London System' },
  { match: /\bitalian\b|giuoco|pianissimo/i, opening: 'Italian Game' },
  { match: /\bscotch\b/i, opening: 'Scotch Game' },
  { match: /\bpetroff\b|\bpetrov\b/i, opening: 'Petroff Defense' },
  { match: /\bcaro[- ]?kann\b|\bcaro\b/i, opening: 'Caro-Kann Defense' },
  { match: /\bfrench\b/i, opening: 'French Defense' },
  { match: /\bscandinavian\b|\bscandi\b|center\s*counter/i, opening: 'Scandinavian Defense' },
  { match: /\bsemi[- ]?slav\b/i, opening: 'Semi-Slav Defense' },
  { match: /\bslav\b/i, opening: 'Slav Defense' },
  { match: /\bcatalan\b/i, opening: 'Catalan Opening' },
  { match: /\benglish\b/i, opening: 'English Opening' },
  { match: /\br[eé]ti\b/i, opening: 'Réti Opening' },
  { match: /\bbenoni\b/i, opening: 'Benoni Defense' },
  { match: /\bqueen'?s?\s+indian\b|\bqid\b/i, opening: "Queen's Indian Defense" },
  { match: /\bgr[uü]nfeld\b/i, opening: 'Grünfeld Defense' },
  { match: /\bking'?s?\s+indian\b|\bkid\b/i, opening: "King's Indian Defense" },
  { match: /\bqueen'?s?\s+gambit|\bqgd\b|\bqga\b/i, opening: "Queen's Gambit" },
  { match: /\bnajdorf|\bsicilian\b/i, opening: 'Sicilian Defense' },
  { match: /\bruy\b|\bspanish\b|\blopez\b/i, opening: 'Ruy Lopez' },
  { match: /\bnimzo/i, opening: 'Nimzo-Indian Defense' },
]

function openingAliasFor(title: string): string | null {
  for (const alias of OPENING_ALIASES) {
    if (alias.match.test(title)) return alias.opening
  }
  return null
}

/** Chapter slide → puzzle set: title match, then opening alias (Bird / London / …). */
export function bookPuzzlesForChapter(chapterTitle: string): BookPuzzle[] {
  const needle = chapterTitle.toLowerCase().trim()
  if (!needle) return []
  const all = allBookPuzzles()
  const byTitle = all.filter((puzzle) => {
    const hay = puzzle.chapterTitle.toLowerCase()
    return hay === needle || hay.includes(needle) || needle.includes(hay)
  })
  if (byTitle.length) return byTitle

  const alias = openingAliasFor(chapterTitle)
  if (!alias) return []
  const aliasKey = alias.toLowerCase()
  return all.filter((puzzle) => {
    const opening = (puzzle.opening || '').toLowerCase()
    const chapter = puzzle.chapterTitle.toLowerCase()
    return opening === aliasKey
      || opening.startsWith(aliasKey)
      || chapter.includes(aliasKey)
      || aliasKey.split(/\s+/).every((part) => part.length > 2 && (opening.includes(part) || chapter.includes(part)))
  })
}

/** Harvest solvable quizzes from a chapter mainline when the catalog has no match. */
export function puzzlesFromMainline(
  opts: {
    chapterTitle: string
    chapterSubtitle?: string
    rootFen: string
    steps: { san: string; comment?: string }[]
    source?: BookPuzzleSource
    copy?: string
    takeaway?: string
  },
): BookPuzzle[] {
  if (opts.steps.length < 1) return []
  return puzzlesFromAnnotated(
    {
      title: opts.chapterTitle,
      subtitle: opts.chapterSubtitle || opts.chapterTitle,
      copy: opts.copy || opts.chapterTitle,
      takeaway: opts.takeaway || 'Find the practical move that fits this chapter.',
      fen: opts.rootFen,
      rootComment: opts.copy || opts.chapterTitle,
      steps: opts.steps,
    },
    opts.source || 'mco',
  )
}

export function bookPuzzlesForSource(source: BookPuzzleSource | 'all') {
  const all = allBookPuzzles()
  if (source === 'all') return all
  return all.filter((p) => p.source === source)
}

export function bookPuzzleById(id: string) {
  return allBookPuzzles().find((p) => p.id === id) ?? null
}

export function bookPuzzleChapters(source: BookPuzzleSource | 'all' = 'all') {
  const map = new Map<string, { title: string; subtitle: string; source: BookPuzzleSource; count: number }>()
  for (const puzzle of bookPuzzlesForSource(source)) {
    const key = `${puzzle.source}:${puzzle.chapterTitle}`
    const prev = map.get(key)
    if (prev) prev.count += 1
    else map.set(key, { title: puzzle.chapterTitle, subtitle: puzzle.chapterSubtitle, source: puzzle.source, count: 1 })
  }
  return [...map.values()]
}

export function gradeBookPuzzle(puzzle: BookPuzzle, san: string) {
  const expected = puzzle.solution[0]
  const ok = Boolean(expected && san === expected)
  const tip = puzzle.planWhy || puzzle.hints[0]
  return {
    result: ok ? 'correct' as const : 'incorrect' as const,
    expected,
    tip,
    feedback: ok
      ? `Correct — ${san}. ${puzzle.hints[2]}`
      : `Try again — free tip: ${tip.slice(0, 140)}`,
  }
}
