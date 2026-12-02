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

/** Extra MCO opening packs (10 each, ≥5 middlegame) for openings not in CURATED_MCO. */
const MCO_OPENING_PACKS: Array<{
  opening: string
  chapterTitle: string
  theme: string
  moments: Array<{ fen: string; solution: string; prompt: string; hints: [string, string, string] }>
}> = [
  {
    opening: 'Italian Game',
    chapterTitle: 'Italian Game (MCO-15)',
    theme: 'Italian centre',
    moments: [
      { fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', solution: 'c3', prompt: 'Italian: prepare Classical or Pianissimo.', hints: ['Build a centre that can open while the bishop eyes f7.', 'c3 keeps both d4 and d3 plans.', 'Pawn to c3.'] },
      { fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2P2N2/PP1P1PPP/RNBQK2R w KQkq - 1 5', solution: 'd3', prompt: 'Pianissimo: keep the centre flexible.', hints: ['Quiet Italian — support e4 without rushing d4.', 'd3 is the Giuoco Pianissimo start.', 'd3.'] },
      { fen: 'r1bqk2r/ppp2ppp/2np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQK2R w KQkq - 0 6', solution: 'O-O', prompt: 'Italian: castle before manoeuvres.', hints: ['Development first — king safety before knight tours.', 'Castle kingside.', 'O-O.'] },
      { fen: 'r1bqk2r/bpp2ppp/p1np1n2/4p3/4P3/1BPP1N2/PP3PPP/RNBQ1RK1 w kq - 2 8', solution: 'Nbd2', prompt: 'Middlegame: start the Spanish-style knight walk.', hints: ['Black tucked …Ba7 — begin Nd2–f1–g3.', 'Queen’s knight heads kingside.', 'Nbd2.'] },
      { fen: 'r1bq1rk1/bpp2ppp/p1np1n2/4p3/4P3/1BPP1N2/PP1N1PPP/R1BQ1RK1 w - - 4 9', solution: 'Re1', prompt: 'Pianissimo middlegame: support e4 and free f1.', hints: ['Prepare Nf1 by vacating e1 ideas.', 'Re1 is the classic connector.', 'Rook to e1.'] },
      { fen: 'r1bq1rk1/bpp2pp1/p1np1n1p/4p3/4P3/1BPP1N2/PP1N1PPP/R1BQR1K1 w - - 0 10', solution: 'Nf1', prompt: 'Continue the classic knight walk.', hints: ['Quiet Italian — reroute toward g3.', 'f1 is the transfer square.', 'Nf1.'] },
      { fen: 'r1bq1rk1/bpp2pp1/p1np1n1p/4p3/4P3/1BPP1N2/PP3PPP/R1BQRNK1 b - - 1 10', solution: 'Be6', prompt: 'Middlegame: challenge the Italian bishop.', hints: ['White’s bishop on b3 is strong — contest it.', '…Be6 is the standard challenge.', 'Bishop to e6.'] },
      { fen: 'r2q1rk1/bpp2pp1/p1npbn1p/4p3/4P3/1BPP1N2/PP3PPP/R1BQRNK1 w - - 2 11', solution: 'Ng3', prompt: 'Land the knight tour.', hints: ['Finish the manoeuvre toward the kingside.', 'Ng3 eyes f5 / h5 ideas.', 'Ng3.'] },
      { fen: 'r2q1rk1/bpp2pp1/p1npbn1p/4p3/4P3/1BPP1NN1/PP3PPP/R1BQR1K1 b - - 3 11', solution: 'Bxb3', prompt: 'Trade the Italian bishop.', hints: ['Clarify the e6–b3 tension.', '…Bxb3 damages White’s queenside structure story.', '…Bxb3.'] },
      { fen: 'r2q1rk1/bpp2pp1/p1np1n1p/4p3/4P3/1bPP1NN1/PP3PPP/R1BQR1K1 w - - 0 12', solution: 'axb3', prompt: 'Recapture and keep the Pianissimo plan.', hints: ['Open the a-file; keep knights headed kingside.', 'axb3 is natural.', 'axb3.'] },
    ],
  },
  {
    opening: "Queen's Gambit",
    chapterTitle: "Queen's Gambit (MCO-15)",
    theme: "Queen's Gambit",
    moments: [
      { fen: 'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1', solution: 'd5', prompt: 'Meet 1.d4 with a classical centre.', hints: ['Stake the centre immediately.', '…d5 is the Queen’s Gambit invitation.', '…d5.'] },
      { fen: 'rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b KQkq - 0 2', solution: 'e6', prompt: 'Decline the gambit solidly.', hints: ['Support d5 without grabbing on c4 yet.', '…e6 is the Orthodox path.', '…e6.'] },
      { fen: 'rnbqkbnr/ppp2ppp/4p3/3p4/2PP4/2N5/PP2PPPP/R1BQKBNR b KQkq - 1 3', solution: 'Nf6', prompt: 'Develop toward the QGD shell.', hints: ['Pressure e4 ideas and prepare …Be7.', 'Knight to f6.', '…Nf6.'] },
      { fen: 'rnbqkb1r/ppp2ppp/4pn2/3p2B1/2PP4/2N5/PP2PPPP/R2QKBNR b KQkq - 3 4', solution: 'Be7', prompt: 'Break the pin calmly.', hints: ['White pinned — unpin and prepare castling.', '…Be7 is Classical.', 'Bishop to e7.'] },
      { fen: 'rnbq1rk1/ppp1bppp/4pn2/3p2B1/2PP4/2N1PN2/PP3PPP/R2QKB1R b KQ - 2 6', solution: 'Nbd7', prompt: 'Orthodox: support …c5 / …dxc4.', hints: ['Complete queenside development.', '…Nbd7 is the Orthodox knight.', '…Nbd7.'] },
      { fen: 'r1bq1rk1/pp1nbppp/2p1pn2/3p2B1/2PP4/2NBPN2/PP3PPP/R2QK2R w KQ - 0 8', solution: 'O-O', prompt: 'Middlegame: castle before the centre opens.', hints: ['Triangle is built — king safety first.', 'Castle kingside.', 'O-O.'] },
      { fen: 'r1bq1rk1/pp1nbppp/2p1pn2/3p2B1/2PP4/2NBPN2/PP3PPP/R2Q1RK1 b - - 1 8', solution: 'dxc4', prompt: 'Orthodox freeing: release the centre.', hints: ['Time the …dxc4 release.', 'Invite Bxc4 then …Nd5.', '…dxc4.'] },
      { fen: 'r1bq1rk1/pp1nbppp/2p1pn2/6B1/2BP4/2N1PN2/PP3PPP/R2Q1RK1 b - - 0 9', solution: 'Nd5', prompt: 'Middlegame: offer trades the Orthodox way.', hints: ['Classic freeing jump after Bxc4.', '…Nd5 challenges the pin.', 'Knight to d5.'] },
      { fen: 'r1bq1rk1/pp1nBppp/2p1p3/3n4/2BP4/2N1PN2/PP3PPP/R2Q1RK1 b - - 0 10', solution: 'Qxe7', prompt: 'Recapture and keep the freeing plan.', hints: ['Bishop took on e7 — recover with the queen.', '…Qxe7 prepares …Nxc3 / …e5.', '…Qxe7.'] },
      { fen: 'r1b2rk1/pp1nqppp/2p1p3/8/2BP4/2R1PN2/PP3PPP/3Q1RK1 b - - 0 12', solution: 'e5', prompt: 'Middlegame break: fight for the centre.', hints: ['After trades, strike with …e5.', 'Active equality plan in the QGD.', '…e5.'] },
    ],
  },
  {
    opening: "King's Indian Defense",
    chapterTitle: "King's Indian Defense (MCO-15)",
    theme: "King's Indian",
    moments: [
      { fen: 'rnbqkb1r/pppppp1p/5np1/8/2PP4/8/PP2PPPP/RNBQKBNR w KQkq - 0 3', solution: 'Nc3', prompt: 'vs KID setup: claim the centre.', hints: ['Black fianchettoed — occupy with knights and e4.', 'Develop toward a classical centre.', 'Nc3.'] },
      { fen: 'rnbqk2r/ppppppbp/5np1/8/2PPP3/2N5/PP3PPP/R1BQKBNR b KQkq - 0 4', solution: 'd6', prompt: 'KID: restrain e5 and prepare castling.', hints: ['White took a big centre — stay flexible.', '…d6 is the Classical backbone.', '…d6.'] },
      { fen: 'rnbq1rk1/ppp1ppbp/3p1np1/8/2PPP3/2N2N2/PP2BPPP/R1BQK2R b KQ - 1 6', solution: 'e5', prompt: 'Classical KID: strike in the centre.', hints: ['You castled — challenge the big centre.', 'Thematic break is …e5.', '…e5.'] },
      { fen: 'rnbq1rk1/ppp2pbp/3p1np1/4p3/2PPP3/2N2N2/PP2BPPP/R1BQK2R w KQ - 0 7', solution: 'O-O', prompt: 'vs KID: castle before closing or clarifying.', hints: ['Black struck with …e5 — finish development.', 'Castle kingside.', 'O-O.'] },
      { fen: 'rnbq1rk1/ppp2pbp/3p1np1/3Pp3/2P1P3/2N2N2/PP2BPPP/R1BQ1RK1 b - - 0 8', solution: 'a5', prompt: 'Closed KID middlegame: gain queenside space.', hints: ['White closed with d5 — Black often expands with …a5.', 'Restrain b4 ideas.', '…a5.'] },
      { fen: 'rnbq1rk1/1pp2pbp/3p1np1/p2Pp3/2P1P3/2N2N2/PP2BPPP/R1BQ1RK1 w - - 0 9', solution: 'Bg5', prompt: 'Classical KID: pin and provoke …h6.', hints: ['Typical White middlegame pressure.', 'Bg5 asks Black to weaken or unpin carefully.', 'Bishop to g5.'] },
      { fen: 'r1bq1rk1/pppnnpbp/3p2p1/3Pp3/2P1P3/2N1B3/PP2BPPP/R2QNRK1 b - - 4 10', solution: 'f5', prompt: 'Closed KID: start the kingside storm.', hints: ['Centre closed — play on the kingside.', 'Classic lever is …f5.', '…f5.'] },
      { fen: 'r1bq1rk1/pppnn1bp/3p2p1/3Ppp2/2P1P3/2N1B3/PP2BPPP/R2QNRK1 w - - 0 11', solution: 'f3', prompt: 'Middlegame: blunt the KID storm.', hints: ['Black pushed …f5 — reinforce e4.', 'f3 keeps the centre firm.', 'f3.'] },
      { fen: 'r1bq1rk1/pppnn1bp/3p2p1/3Ppp2/2P1P3/2N1BP2/PP2B1PP/R2QNRK1 b - - 0 11', solution: 'f4', prompt: 'KID attack: gain kingside space.', hints: ['If White reinforces quietly, clamp with …f4.', 'Space for a later g-pawn storm.', '…f4.'] },
      { fen: 'r1bq1rk1/pppnn1bp/3p2p1/3Pp3/2P1Pp2/2N1BP2/PP2B1PP/R2QNRK1 w - - 0 12', solution: 'Bf2', prompt: 'Middlegame: tuck the bishop and prepare g3/c5 ideas.', hints: ['Black closed the kingside — reposition calmly.', 'Bf2 is a standard Classical regroup.', 'Bishop to f2.'] },
    ],
  },
]

function buildMcoPuzzles(): BookPuzzle[] {
  const out: BookPuzzle[] = []
  for (const pack of MCO_OPENING_PACKS) {
    pack.moments.forEach((spec, index) => {
      const built = puzzleFrom({
        id: `book:mco:${slug(pack.opening)}:${index + 1}`,
        fen: spec.fen,
        solution: spec.solution,
        prompt: spec.prompt,
        source: 'mco',
        chapterTitle: pack.chapterTitle,
        chapterSubtitle: 'Modern Chess Openings',
        theme: pack.theme,
        hints: spec.hints,
        opening: pack.opening,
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

/** Chapter slide → puzzle set: match by title substring either way. */
export function bookPuzzlesForChapter(chapterTitle: string): BookPuzzle[] {
  const needle = chapterTitle.toLowerCase().trim()
  if (!needle) return []
  return allBookPuzzles().filter((puzzle) => {
    const hay = puzzle.chapterTitle.toLowerCase()
    return hay === needle || hay.includes(needle) || needle.includes(hay)
  })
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
