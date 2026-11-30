import { Chess } from 'chess.js'
import { REASSESS_EXAMPLES, type ReassessExample } from '@/lib/books/reassess-examples'
import type { PuzzleSpec } from '@atelier/chess'

export type BookPuzzleSource = 'reassess' | 'mco'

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
  },
): BookPuzzle | null {
  try {
    const game = new Chess(opts.fen)
    if (!game.move(opts.solution)) return null
  } catch {
    return null
  }
  return {
    id: opts.id,
    fen: opts.fen,
    prompt: opts.prompt,
    solution: [opts.solution],
    origin: 'authored',
    opening: opts.opening,
    phase: 'middlegame',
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
  if (/king safety|central king/i.test(title)) return 'King safety'
  if (/static|dynamic|isolani/i.test(title)) return 'Statics vs dynamics'
  if (/planning|dark-square|imbalance|orange/i.test(title)) return 'Planning'
  return 'Imbalances'
}

/** Three teaching moments per Reassess chapter: open, continue, payoff. */
function puzzlesFromReassess(example: ReassessExample): BookPuzzle[] {
  const steps = example.steps
  if (steps.length < 1) return []
  const theme = themeFromTitle(example.title)
  const baseId = `book:reassess:${slug(example.title)}`
  const out: BookPuzzle[] = []

  const first = steps[0]!
  const open = puzzleFrom({
    id: `${baseId}:1`,
    fen: example.fen,
    solution: first.san,
    prompt: `${example.title.split('—')[0]?.trim() || theme}: find the key move.`,
    source: 'reassess',
    chapterTitle: example.title,
    chapterSubtitle: example.subtitle,
    theme,
    hints: [
      example.rootComment.slice(0, 180),
      example.takeaway,
      first.comment?.trim() || `Look for the move that fits the imbalance: ${theme.toLowerCase()}.`,
    ],
    planWhy: example.takeaway,
  })
  if (open) out.push(open)

  // Second puzzle: after our first + opponent reply, find the follow-up.
  if (steps.length >= 3) {
    const midFen = fenAfter(example.fen, [steps[0]!.san, steps[1]!.san])
    const follow = steps[2]!
    if (midFen) {
      const mid = puzzleFrom({
        id: `${baseId}:2`,
        fen: midFen,
        solution: follow.san,
        prompt: `Keep the plan going — what is the next punch?`,
        source: 'reassess',
        chapterTitle: example.title,
        chapterSubtitle: example.subtitle,
        theme,
        hints: [
          `You already played ${steps[0]!.san}. The imbalance is still ${theme.toLowerCase()}.`,
          example.takeaway,
          follow.comment?.trim() || steps[0]!.comment?.trim() || 'Continue the same idea — do not drift into a quiet move.',
        ],
        planWhy: example.takeaway,
      })
      if (mid) out.push(mid)
    }
  }

  // Third puzzle: later critical ply (prefer a commented “payoff” move), or branch-aware first choice again with different framing.
  if (steps.length >= 5) {
    // Walk to a later same-side move (index 4 if same color as start, else 5).
    const startSide = sideOf(example.fen)
    let idx = 4
    while (idx < steps.length) {
      const prefix = steps.slice(0, idx).map((s) => s.san)
      const fen = fenAfter(example.fen, prefix)
      if (!fen) break
      if (sideOf(fen) === startSide) {
        const step = steps[idx]!
        const late = puzzleFrom({
          id: `${baseId}:3`,
          fen,
          solution: step.san,
          prompt: `Payoff position — convert the ${theme.toLowerCase()} advantage.`,
          source: 'reassess',
          chapterTitle: example.title,
          chapterSubtitle: example.subtitle,
          theme,
          hints: [
            `Remember the chapter idea: ${example.copy.slice(0, 140)}`,
            example.takeaway,
            step.comment?.trim() || 'The position asks you to cash in what you already built.',
          ],
          planWhy: example.takeaway,
        })
        if (late) out.push(late)
        break
      }
      idx += 1
    }
  }

  // Fallback third: use a branch “trap” framing if we still need one — ask for the main move from the root again with trap wording only when we have branches.
  if (out.length < 3 && example.branches?.[0]?.[0] && first) {
    const trap = puzzleFrom({
      id: `${baseId}:3`,
      fen: example.fen,
      solution: first.san,
      prompt: `Trap check — the flashy try fails. What is the real move?`,
      source: 'reassess',
      chapterTitle: example.title,
      chapterSubtitle: example.subtitle,
      theme,
      hints: [
        `A tempting alternative is ${example.branches[0][0].san}, but it misses the chapter’s idea.`,
        example.takeaway,
        first.comment?.trim() || example.rootComment.slice(0, 160),
      ],
      planWhy: example.takeaway,
    })
    if (trap && !out.some((p) => p.id === trap.id)) out.push(trap)
  }

  // Ensure exactly up to 3; if still short, duplicate later mid-line if possible.
  while (out.length < 3 && steps.length >= 7) {
    const idx = 2 + out.length * 2
    if (idx >= steps.length) break
    const prefix = steps.slice(0, idx).map((s) => s.san)
    const fen = fenAfter(example.fen, prefix)
    const step = steps[idx]
    if (!fen || !step) break
    const extra = puzzleFrom({
      id: `${baseId}:${out.length + 1}`,
      fen,
      solution: step.san,
      prompt: `Another test from ${example.title.split('—')[0]?.trim() || theme}.`,
      source: 'reassess',
      chapterTitle: example.title,
      chapterSubtitle: example.subtitle,
      theme,
      hints: [
        example.rootComment.slice(0, 160),
        example.takeaway,
        step.comment?.trim() || 'Stay faithful to the imbalance.',
      ],
    })
    if (!extra) break
    if (out.some((p) => p.fen === extra.fen && p.solution[0] === extra.solution[0])) break
    out.push(extra)
  }

  return out.slice(0, 3)
}

/** Curated MCO opening quizzes — idea-first prompts, chapter-tied hints. */
const MCO_PUZZLE_SPECS: Array<{
  id: string
  opening: string
  chapterTitle: string
  theme: string
  fen: string
  solution: string
  prompt: string
  hints: [string, string, string]
}> = [
  {
    id: 'book:mco:italian:1',
    opening: 'Italian Game',
    chapterTitle: 'Italian Game repertoire (MCO-15)',
    theme: 'Italian centre',
    fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    solution: 'c3',
    prompt: 'Italian Game: prepare the classical central break.',
    hints: [
      'The Italian bishop already eyes f7 — now build a centre that can open.',
      'Quiet support of d4 keeps options: classical or Pianissimo.',
      'A pawn to c3 prepares d4 without blocking the bishop.',
    ],
  },
  {
    id: 'book:mco:italian:2',
    opening: 'Italian Game',
    chapterTitle: 'Italian Game repertoire (MCO-15)',
    theme: 'Italian centre',
    fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2P2N2/PP1P1PPP/RNBQK2R w KQkq - 1 5',
    solution: 'd4',
    prompt: 'Italian Game: open the centre while Black’s king is still home.',
    hints: [
      'You prepared c3 — cash the classical break before Black castles quietly.',
      'Opening the centre favors the better-developed side.',
      'Push the d-pawn and accept the tension.',
    ],
  },
  {
    id: 'book:mco:italian:3',
    opening: 'Italian Game',
    chapterTitle: 'Italian Game — Pianissimo (MCO-15)',
    theme: 'Pianissimo manoeuvre',
    fen: 'r1bq1rk1/bpp2pp1/p1np1n1p/4p3/4P3/1BPP1N2/PP1N1PPP/R1BQR1K1 w - - 0 10',
    solution: 'Nf1',
    prompt: 'Pianissimo: continue the classic knight walk.',
    hints: [
      'In the quiet Italian, the queen’s knight often reroutes toward the kingside.',
      'You already played Nd2 and Re1 — free f1 for the knight.',
      'Step the knight back toward g3 via f1.',
    ],
  },
  {
    id: 'book:mco:qg:1',
    opening: "Queen's Gambit",
    chapterTitle: "Queen's Gambit repertoire (MCO-15)",
    theme: "Queen's Gambit",
    fen: 'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 0 2',
    solution: 'c4',
    prompt: "Queen’s Gambit: challenge Black’s centre without giving an easy …e5.",
    hints: [
      'White’s second move fights for the centre with a wing pawn.',
      'Pressure d5 and keep Black from freeing with …e5 too easily.',
      'The classic gambit pawn thrust.',
    ],
  },
  {
    id: 'book:mco:qg:2',
    opening: "Queen's Gambit",
    chapterTitle: "Queen's Gambit repertoire (MCO-15)",
    theme: 'QGD shell',
    fen: 'rnbqkb1r/ppp2ppp/4pn2/3p4/2PP4/2N5/PP2PPPP/R1BQKBNR w KQkq - 2 4',
    solution: 'Bg5',
    prompt: 'QGD: pin the knight and keep classical pressure.',
    hints: [
      'Black declined with …e6 — develop with a pin before Black gets tidy.',
      'The classical QGD shell often starts with a bishop pin on f6.',
      'Develop the dark-squared bishop to g5.',
    ],
  },
  {
    id: 'book:mco:qg:3',
    opening: "Queen's Gambit",
    chapterTitle: "Queen's Gambit Accepted (MCO-15)",
    theme: 'QGA',
    fen: 'rnbqkbnr/ppp1pppp/8/8/2pP4/8/PP2PPPP/RNBQKBNR w KQkq - 0 3',
    solution: 'Nf3',
    prompt: 'QGA: develop and stop …e5 before grabbing on c4.',
    hints: [
      'Black took on c4 — do not rush the bishop out before stopping …e5.',
      'Natural development restrains Black’s free centre.',
      'Bring the king’s knight out first.',
    ],
  },
  {
    id: 'book:mco:sicilian:1',
    opening: 'Sicilian Defense',
    chapterTitle: 'Sicilian Defense repertoire (MCO-15)',
    theme: 'Open Sicilian',
    fen: 'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
    solution: 'Nf3',
    prompt: 'Sicilian: prepare the open centre.',
    hints: [
      'Against …c5, White usually develops toward d4.',
      'The Open Sicilian starts with a knight supporting the break.',
      'Nf3 is the gateway to d4.',
    ],
  },
  {
    id: 'book:mco:sicilian:2',
    opening: 'Sicilian Defense',
    chapterTitle: 'Sicilian Defense repertoire (MCO-15)',
    theme: 'Najdorf',
    fen: 'rnbqkb1r/1p2pppp/p2p1n2/8/3NP3/2N5/PPP2PPP/R1BQKB1R w KQkq - 0 6',
    solution: 'Be3',
    prompt: 'Najdorf English Attack start — develop with long-castle ideas.',
    hints: [
      'Black played …a6 — a common White setup is Be3, Qd2, and opposite-side castling.',
      'Support a kingside pawn storm while eyeing queenside castling.',
      'Park the bishop on e3.',
    ],
  },
  {
    id: 'book:mco:sicilian:3',
    opening: 'Sicilian Defense',
    chapterTitle: 'Sicilian Defense repertoire (MCO-15)',
    theme: 'Najdorf',
    fen: 'rnbqkb1r/1p3ppp/p2ppn2/8/3NP3/2N1B3/PPP2PPP/R2QKB1R w KQkq - 0 7',
    solution: 'f3',
    prompt: 'English Attack: solidify e4 and prepare Qd2.',
    hints: [
      'With Be3 already out, clamp e4 before Black’s …d5 ideas.',
      'The English Attack pawn shield also prepares a later g4 storm.',
      'A quiet f3 keeps the centre firm.',
    ],
  },
  {
    id: 'book:mco:kid:1',
    opening: "King's Indian Defense",
    chapterTitle: "King's Indian Defense repertoire (MCO-15)",
    theme: "King's Indian",
    fen: 'rnbqkb1r/pppppp1p/5np1/8/2PP4/8/PP2PPPP/RNBQKBNR w KQkq - 0 3',
    solution: 'Nc3',
    prompt: 'vs King’s Indian setup: claim the centre.',
    hints: [
      'Black fianchettoed the kingside — White usually occupies with knights and e4.',
      'Develop toward a classical centre.',
      'Nc3 is the natural follow-up.',
    ],
  },
  {
    id: 'book:mco:kid:2',
    opening: "King's Indian Defense",
    chapterTitle: "King's Indian Defense repertoire (MCO-15)",
    theme: 'Classical KID',
    fen: 'rnbq1rk1/ppp1ppbp/3p1np1/8/2PPP3/2N2N2/PP2BPPP/R1BQK2R b KQ - 1 6',
    solution: 'e5',
    prompt: 'Classical KID: strike in the centre.',
    hints: [
      'You castled — now challenge White’s big centre.',
      'The thematic KID break fights for e5 (or sometimes …c5).',
      'Push …e5.',
    ],
  },
  {
    id: 'book:mco:kid:3',
    opening: "King's Indian Defense",
    chapterTitle: "King's Indian Defense repertoire (MCO-15)",
    theme: 'Classical KID',
    fen: 'r1bq1rk1/pppnnpbp/3p2p1/3Pp3/2P1P3/2N1B3/PP2BPPP/R2QNRK1 b - - 4 10',
    solution: 'f5',
    prompt: 'Closed KID: start the kingside storm.',
    hints: [
      'The centre is closed — Black’s play is on the kingside.',
      'After …e5 and d5, prepare the classic pawn lever.',
      '…f5 is the thematic storm.',
    ],
  },
  {
    id: 'book:mco:nimzo:1',
    opening: 'Nimzo-Indian Defense',
    chapterTitle: 'Nimzo-Indian Defense repertoire (MCO-15)',
    theme: 'Nimzo-Indian',
    fen: 'rnbqk2r/pppp1ppp/4pn2/8/1bPP4/2N5/PP2PPPP/R1BQKBNR w KQkq - 2 4',
    solution: 'e3',
    prompt: 'Nimzo: solidify the centre after the pin.',
    hints: [
      'Black pinned the knight — White often answers with a solid centre.',
      'Support d4 and free the light bishop calmly.',
      'e3 is the classical Rubinstein start.',
    ],
  },
  {
    id: 'book:mco:nimzo:2',
    opening: 'Nimzo-Indian Defense',
    chapterTitle: 'Nimzo-Indian Defense repertoire (MCO-15)',
    theme: 'Nimzo-Indian',
    fen: 'rnbqkb1r/pppp1ppp/4pn2/8/2PP4/2N5/PP2PPPP/R1BQKBNR b KQkq - 2 3',
    solution: 'Bb4',
    prompt: 'Nimzo-Indian: pin the knight and fight for e4.',
    hints: [
      'After 1.d4 Nf6 2.c4 e6 3.Nc3, Black’s idea is to restrain e4.',
      'A pin on c3 is the Nimzo signature.',
      'Develop the bishop to b4.',
    ],
  },
  {
    id: 'book:mco:nimzo:3',
    opening: 'Nimzo-Indian Defense',
    chapterTitle: 'Nimzo-Indian Defense repertoire (MCO-15)',
    theme: 'Nimzo-Indian',
    fen: 'rnbqk2r/pp1p1ppp/4pn2/2p5/1bPP4/2N1P3/PP3PPP/R1BQKBNR w KQkq - 0 5',
    solution: 'Bd3',
    prompt: 'Nimzo Rubinstein: develop and eye the kingside.',
    hints: [
      'Black challenged with …c5 — keep developing without panic.',
      'The light-squared bishop belongs on the attacking diagonal.',
      'Bd3 is the natural piece-out move.',
    ],
  },
]

function buildMcoPuzzles(): BookPuzzle[] {
  const out: BookPuzzle[] = []
  for (const spec of MCO_PUZZLE_SPECS) {
    // For nimzo:2 the fen is before Bb4 — fix: fen should be position where Black to play Bb4
    const built = puzzleFrom({
      id: spec.id,
      fen: spec.fen,
      solution: spec.solution,
      prompt: spec.prompt,
      source: 'mco',
      chapterTitle: spec.chapterTitle,
      chapterSubtitle: 'Modern Chess Openings',
      theme: spec.theme,
      hints: spec.hints,
      opening: spec.opening,
      planWhy: spec.hints[1],
    })
    if (built) out.push(built)
  }
  return out
}

let cached: BookPuzzle[] | null = null

export function allBookPuzzles(): BookPuzzle[] {
  if (cached) return cached
  const reassess = REASSESS_EXAMPLES.flatMap(puzzlesFromReassess)
  cached = [...reassess, ...buildMcoPuzzles()]
  return cached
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
  return {
    result: ok ? 'correct' as const : 'incorrect' as const,
    expected,
    feedback: ok
      ? `Correct — ${san}. ${puzzle.hints[2]}`
      : `Not ${san}. Remember: ${puzzle.hints[0].slice(0, 120)}`,
  }
}
