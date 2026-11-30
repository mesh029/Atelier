import { and, eq, ilike, or } from 'drizzle-orm'
import { Chess } from 'chess.js'
import { START_FEN, validateFen } from '@atelier/chess'
import { db } from '@/lib/db'
import { importedGames, lessons, puzzles, studyNodes } from '@/lib/db/schema'
import { requireUser } from '@/lib/current-user'
import { fetchExplorer, verifiedPractical, verifiedTactic } from '@/lib/research/sources'
import { gradeAndStore } from '@/lib/progress-store'

type Phase = 'middlegame' | 'endgame'

const OPENING_SEEDS: Record<string, string[]> = {
  'Bird Opening': ['f4'],
  'Italian Game': ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'],
  'Ruy Lopez': ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'],
  'Sicilian Defense': ['e4', 'c5'],
  'French Defense': ['e4', 'e6'],
  'Caro-Kann Defense': ['e4', 'c6'],
  "Queen's Gambit": ['d4', 'd5', 'c4'],
  "King's Indian Defense": ['d4', 'Nf6', 'c4', 'g6'],
  'London System': ['d4', 'd5', 'Nf3', 'Nf6', 'Bf4'],
  'English Opening': ['c4'],
}

function detectPhase(fen: string): Phase {
  try {
    const game = new Chess(fen)
    const board = game.board()
    let nonKings = 0
    let queens = 0
    for (const row of board) {
      for (const piece of row) {
        if (!piece || piece.type === 'k') continue
        nonKings += 1
        if (piece.type === 'q') queens += 1
      }
    }
    if (nonKings <= 8 || (queens <= 1 && nonKings <= 10)) return 'endgame'
    return 'middlegame'
  } catch {
    return 'middlegame'
  }
}

function fullmoveOf(fen: string) {
  return Number(fen.split(' ')[5] || '1')
}

function fenAfterSans(sans: string[]) {
  const game = new Chess()
  for (const san of sans) {
    try {
      if (!game.move(san)) return null
    } catch {
      return null
    }
  }
  return game.fen()
}

function promptWithMeta(input: { phase: Phase; opening: string; sourceGame: string; sourceLessonId?: string | null; planWhy: string }) {
  return [
    `[${input.phase.toUpperCase()} PUZZLE · ${input.opening}]`,
    'Find the best practical move from this position.',
    `Source: ${input.sourceGame}`,
    `SourceLesson: ${input.sourceLessonId || ""}`,
    `Plan: ${input.planWhy}`,
  ].join('\n')
}

function parsePromptMeta(prompt: string) {
  const source = /Source:\s*(.+)/i.exec(prompt)?.[1]?.trim() ?? ''
  const sourceLessonId = /SourceLesson:\s*(.+)/i.exec(prompt)?.[1]?.trim() ?? ''
  const plan = /Plan:\s*(.+)/i.exec(prompt)?.[1]?.trim() ?? ''
  const tag = /^\[(MIDDLEGAME|ENDGAME) PUZZLE · (.+)\]/i.exec(prompt)
  const phase = (tag?.[1]?.toLowerCase() === 'endgame' ? 'endgame' : 'middlegame') as Phase
  const opening = tag?.[2]?.trim() || 'General'
  return { sourceGame: source, sourceLessonId: sourceLessonId || null, planWhy: plan, phase, opening }
}

async function openingCandidates(userId: string, opening: string, phase: Phase) {
  const needle = `%${opening}%`
  const matchingLessons = await db.select().from(lessons).where(and(
    eq(lessons.userId, userId),
    or(ilike(lessons.title, needle), ilike(lessons.subtitle, needle), ilike(lessons.copy, needle)),
  ))
  if (!matchingLessons.length) return [] as Array<{ fen: string; sourceGame: string; sourceLessonId: string | null; planWhy: string }>

  const lessonIds = matchingLessons.map((lesson) => lesson.id)
  const nodes = await db.select().from(studyNodes).where(or(...lessonIds.map((id) => eq(studyNodes.lessonId, id))))

  const lessonById = new Map(matchingLessons.map((lesson) => [lesson.id, lesson]))
  const unique = new Set<string>()
  const picked: Array<{ fen: string; sourceGame: string; sourceLessonId: string | null; planWhy: string }> = []
  for (const node of nodes) {
    if (unique.has(node.fen)) continue
    if (detectPhase(node.fen) !== phase) continue
    // Skip very early book positions — need a real middlegame/endgame decision.
    if (phase === 'middlegame' && fullmoveOf(node.fen) < 8) continue
    const owner = lessonById.get(node.lessonId)
    const sourceGame = owner ? `${owner.title}${owner.subtitle ? ` (${owner.subtitle})` : ''}` : opening
    const planWhy = owner?.takeaway || owner?.copy || `Typical ${phase} plan from ${opening}.`
    picked.push({ fen: node.fen, sourceGame, sourceLessonId: owner?.id ?? null, planWhy: String(planWhy).slice(0, 260) })
    unique.add(node.fen)
    if (picked.length >= 22) break
  }
  return picked
}

function seedSansFor(opening: string) {
  const exact = OPENING_SEEDS[opening]
  if (exact) return exact
  const key = Object.keys(OPENING_SEEDS).find((name) => name.toLowerCase() === opening.toLowerCase()
    || opening.toLowerCase().includes(name.toLowerCase())
    || name.toLowerCase().includes(opening.toLowerCase()))
  return key ? OPENING_SEEDS[key] : []
}

async function onlineOpeningCandidates(opening: string, phase: Phase) {
  const seeds = seedSansFor(opening)
  const seedFen = seeds.length ? fenAfterSans(seeds) : START_FEN
  const minFullmove = phase === 'endgame' ? 24 : 10
  const picked: Array<{ fen: string; sourceGame: string; sourceLessonId: string | null; planWhy: string; openingLabel: string }> = []
  const seen = new Set<string>()

  const pushCandidate = (fen: string, openingLabel: string, explorer: Awaited<ReturnType<typeof fetchExplorer>>) => {
    if (seen.has(fen)) return
    if (fullmoveOf(fen) < minFullmove) return
    if (detectPhase(fen) !== phase) return
    seen.add(fen)
    const topGame = explorer.games?.[0]
    const sourceGame = topGame
      ? `${topGame.white} vs ${topGame.black}${topGame.year ? ` (${topGame.year})` : ''} · Lichess Masters`
      : `Lichess Masters · ${openingLabel}`
    picked.push({
      fen,
      sourceGame,
      sourceLessonId: null,
      openingLabel,
      planWhy: `Theme from ${openingLabel}: convert the opening structure into a practical ${phase} plan before forcing tactics.`,
    })
  }

  // Walk the masters mainline from the opening seed — BFS never reaches middlegame depth in time.
  let fen = seedFen || START_FEN
  let openingLabel = opening
  for (let ply = 0; ply < 40 && picked.length < 12; ply += 1) {
    const explorer = await fetchExplorer(fen).catch(() => null)
    if (!explorer) break
    if (explorer.opening) openingLabel = explorer.opening
    pushCandidate(fen, openingLabel, explorer)

    // Once deep enough, also sample the next most common alternatives as extra puzzles.
    if (fullmoveOf(fen) >= Math.max(8, minFullmove - 2)) {
      for (const move of (explorer.moves ?? []).slice(1, 3)) {
        try {
          const side = new Chess(fen)
          if (!side.move(move.san)) continue
          const sideExplorer = await fetchExplorer(side.fen()).catch(() => null)
          if (!sideExplorer) continue
          pushCandidate(side.fen(), sideExplorer.opening || openingLabel, sideExplorer)
        } catch {
          // ignore
        }
      }
    }

    const top = explorer.moves?.[0]
    if (!top?.san) break
    try {
      const game = new Chess(fen)
      if (!game.move(top.san)) break
      fen = game.fen()
    } catch {
      break
    }
  }

  return picked
}

async function openingOptions(userId: string) {
  const common = [
    'Bird Opening',
    'Italian Game',
    'Ruy Lopez',
    'Sicilian Defense',
    'French Defense',
    'Caro-Kann Defense',
    "Queen's Gambit",
    "King's Indian Defense",
    'London System',
    'English Opening',
  ]
  const rows = await db.select().from(importedGames).where(eq(importedGames.userId, userId))
  const dynamic = [...new Set(rows.map((row) => row.opening || row.eco).filter((value): value is string => Boolean(value)).slice(0, 24))]
  return [...new Set([...dynamic, ...common])]
}

export async function GET(request: Request) {
  const user = await requireUser()
  const url = new URL(request.url)
  if (url.searchParams.get('intent') !== 'openings') return Response.json({ ok: true })
  const options = await openingOptions(user.id)
  return Response.json({ openings: options })
}

export async function POST(request: Request) {
  const body = await request.json() as {
    fen?: string
    lessonId?: string
    san?: string
    puzzleId?: string
    opening?: string
    phase?: Phase | 'any'
  }
  if (body.san) {
    const user = await requireUser()
    const fen = body.fen ? validateFen(body.fen) : null
    if (!fen || !body.san) return Response.json({ error: 'Missing exercise.' }, { status: 400 })
    try {
      const graded = await gradeAndStore({ userId: user.id, fen, san: body.san, puzzleId: body.puzzleId, lessonId: body.lessonId })
      if (graded.result !== 'incorrect' || !body.puzzleId) return Response.json(graded)
      const [puzzle] = await db.select().from(puzzles).where(eq(puzzles.id, body.puzzleId)).limit(1)
      const meta = puzzle ? parsePromptMeta(puzzle.prompt) : null
      return Response.json({
        ...graded,
        feedback: meta
          ? `From ${meta.sourceGame}: ${meta.planWhy}`
          : 'Not quite. Step back and find the practical plan before forcing tactics.',
        sourceGame: meta?.sourceGame || null,
        sourceLessonId: meta?.sourceLessonId || null,
        phase: meta?.phase || detectPhase(fen),
        opening: meta?.opening || null,
        planWhy: meta?.planWhy || null,
      })
    } catch (error) {
      return Response.json({ error: error instanceof Error ? error.message : 'Could not grade the move.' }, { status: 400 })
    }
  }

  const fen = body.fen ? validateFen(body.fen) : null
  if (!fen) return Response.json({ error: 'That position is not legal.' }, { status: 400 })
  const user = await requireUser()
  const requestedOpening = (body.opening || '').trim()
  const requestedPhase = body.phase === 'endgame' ? 'endgame' : 'middlegame'
  // Opening training asks for practical plans; bare-position requests still require a verified tactic.
  const usePractical = Boolean(requestedOpening)

  let selectedFen: string | null = null
  let sourceGame = requestedOpening || 'Current position'
  let sourceLessonId: string | null = null
  let planWhy = `Find the practical ${requestedPhase} move from this position.`
  let openingLabel = requestedOpening || 'Current position'
  let report: Awaited<ReturnType<typeof verifiedPractical>>['report'] | null = null
  let solutionSan: string | null = null

  async function tryCandidate(candidate: {
    fen: string
    sourceGame: string
    sourceLessonId: string | null
    planWhy: string
    openingLabel?: string
  }) {
    if (usePractical) {
      const verdict = await verifiedPractical(candidate.fen)
      if (!verdict.move) return false
      selectedFen = candidate.fen
      sourceGame = candidate.sourceGame
      sourceLessonId = candidate.sourceLessonId
      planWhy = candidate.planWhy
      openingLabel = candidate.openingLabel || requestedOpening || openingLabel
      report = verdict.report
      solutionSan = verdict.move.san
      return true
    }
    const verdict = await verifiedTactic(candidate.fen)
    if (!verdict.tactic) return false
    selectedFen = candidate.fen
    sourceGame = candidate.sourceGame
    sourceLessonId = candidate.sourceLessonId
    planWhy = candidate.planWhy
    openingLabel = candidate.openingLabel || requestedOpening || openingLabel
    report = verdict.report
    solutionSan = verdict.tactic.san
    return true
  }

  if (requestedOpening) {
    const candidates = await openingCandidates(user.id, requestedOpening, requestedPhase)
    for (const candidate of candidates) {
      if (await tryCandidate({ ...candidate, openingLabel: requestedOpening })) break
    }

    if (!selectedFen) {
      const online = await onlineOpeningCandidates(requestedOpening, requestedPhase)
      for (const candidate of online) {
        if (await tryCandidate(candidate)) break
      }
    }
  } else {
    await tryCandidate({
      fen,
      sourceGame: 'Current position',
      sourceLessonId: null,
      planWhy: `Find the practical ${requestedPhase} move from this position.`,
      openingLabel: 'Current position',
    })
  }

  if (!selectedFen || !solutionSan || !report) {
    return Response.json({
      puzzle: null,
      engine: report,
      message: requestedOpening
        ? `No verified ${requestedPhase} plan found for ${requestedOpening} yet. Try another opening or phase.`
        : 'No verified tactic in this position.',
    })
  }

  const id = crypto.randomUUID()
  const phase = detectPhase(selectedFen)
  const prompt = promptWithMeta({ phase, opening: openingLabel, sourceGame, sourceLessonId, planWhy })
  await db.insert(puzzles).values({
    id,
    userId: user.id,
    lessonId: body.lessonId ?? null,
    fen: selectedFen,
    solution: [solutionSan],
    prompt,
    verified: true,
    origin: 'generated',
  })
  if (body.lessonId) {
    const [owned] = await db.select().from(puzzles).where(and(eq(puzzles.id, id), eq(puzzles.userId, user.id))).limit(1)
    if (!owned) {
      return Response.json({
        puzzle: { id: null, fen: selectedFen, prompt, solution: [solutionSan], origin: 'generated', phase, opening: openingLabel, sourceGame, sourceLessonId, planWhy },
        engine: report,
        message: '',
      })
    }
  }
  return Response.json({
    puzzle: { id, fen: selectedFen, prompt, solution: [solutionSan], origin: 'generated', phase, opening: openingLabel, sourceGame, sourceLessonId, planWhy },
    engine: report,
    message: requestedOpening ? `${requestedOpening} · ${phase} puzzle loaded.` : '',
  })
}
