import Groq from 'groq-sdk'
import { Chess } from 'chess.js'
import { validateFen, type PuzzleSpec } from '@atelier/chess'
import { coachQuota } from '@/lib/research/explain'
import { verifiedPractical } from '@/lib/research/sources'

export type UniqueQuizCraft = {
  puzzle: PuzzleSpec | null
  tip: string
  rewardLine: string
  quota: ReturnType<typeof coachQuota>
  unavailable?: string
  message?: string
}

/**
 * Standard method: engine picks the practical move from the user's position,
 * Groq writes a unique prompt + hints + reward copy grounded in that move only.
 */
export async function craftUniqueQuiz(input: {
  userId: string
  fen: string
  opening?: string
  phase?: 'middlegame' | 'endgame'
  lessonTitle?: string
  lessonCopy?: string
  takeaway?: string
  sourceLessonId?: string | null
}): Promise<UniqueQuizCraft> {
  const fen = validateFen(input.fen)
  if (!fen) {
    return { puzzle: null, tip: '', rewardLine: '', quota: coachQuota(input.userId), unavailable: 'That position is not legal.' }
  }

  const verdict = await verifiedPractical(fen)
  if (!verdict.move?.san) {
    return {
      puzzle: null,
      tip: input.takeaway || 'Step back and look for the practical plan.',
      rewardLine: '',
      quota: coachQuota(input.userId),
      unavailable: 'No verified practical move in this position yet.',
    }
  }

  const solutionSan = verdict.move.san
  const opening = input.opening || 'Your study line'
  const phase = input.phase || (Number(fen.split(' ')[5] || '1') >= 12 ? 'middlegame' : 'middlegame')
  const grounded = {
    fen,
    solutionSan,
    opening,
    phase,
    lessonTitle: input.lessonTitle || '',
    takeaway: (input.takeaway || '').slice(0, 280),
    lessonCopy: (input.lessonCopy || '').slice(0, 400),
  }

  let prompt = `[${phase.toUpperCase()} QUIZ · ${opening}] Find the practical move.`
  let hints: [string, string, string] = [
    input.takeaway || `Think about the typical ${opening} plan.`,
    `The move improves your pieces without forcing a flashy tactic.`,
    `The practical move is ${solutionSan}.`,
  ]
  let rewardLine = `Clean! ${solutionSan} fits the ${opening} idea.`
  let tip = input.takeaway || `In the ${opening}, prefer the practical improving move over the flashy try.`
  let quota = coachQuota(input.userId)

  if (process.env.GROQ_API_KEY) {
    // Soft gate: still return an engine-verified quiz if coach quota is spent.
    const { consumeForQuiz } = await import('@/lib/puzzles/quiz-quota')
    const gate = consumeForQuiz(input.userId)
    quota = gate.quota
    if (gate.ok) {
      try {
        const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })
        const model = process.env.GROQ_TEXT_MODEL || 'llama-3.3-70b-versatile'
        const completion = await groq.chat.completions.create({
          model,
          temperature: 0.55,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content: [
                'You write short chess quiz copy for students.',
                'You MUST treat solutionSan as the only correct answer — never invent another move.',
                'Return JSON with keys: prompt (string, under 110 chars), hints (array of exactly 3 short strings),',
                'rewardLine (celebration under 90 chars), tip (opening tip under 140 chars for wrong tries).',
                'Tone: warm, sharp, ChessKid-cool — no spoilers of the SAN in prompt or first two hints.',
                'Hint 3 may name the idea but still avoid giving the SAN unless essential.',
              ].join(' '),
            },
            { role: 'user', content: JSON.stringify(grounded) },
          ],
        })
        const raw = completion.choices[0]?.message?.content?.trim() ?? '{}'
        const parsed = JSON.parse(raw) as {
          prompt?: string
          hints?: string[]
          rewardLine?: string
          tip?: string
        }
        if (parsed.prompt) prompt = parsed.prompt.slice(0, 140)
        if (Array.isArray(parsed.hints) && parsed.hints.length >= 3) {
          hints = [
            String(parsed.hints[0]).slice(0, 180),
            String(parsed.hints[1]).slice(0, 180),
            String(parsed.hints[2]).slice(0, 180),
          ]
        }
        if (parsed.rewardLine) rewardLine = parsed.rewardLine.slice(0, 120)
        if (parsed.tip) tip = parsed.tip.slice(0, 180)
      } catch {
        // Keep engine-backed defaults.
      }
    }
  }

  // Never leak a wrong solution if Groq drifted — re-check legality of solutionSan.
  try {
    const probe = new Chess(fen)
    if (!probe.move(solutionSan)) {
      return { puzzle: null, tip, rewardLine: '', quota, unavailable: 'Engine move could not be replayed.' }
    }
  } catch {
    return { puzzle: null, tip, rewardLine: '', quota, unavailable: 'Engine move could not be replayed.' }
  }

  const puzzle: PuzzleSpec = {
    id: crypto.randomUUID(),
    fen,
    prompt,
    solution: [solutionSan],
    origin: 'generated',
    opening,
    phase,
    sourceGame: input.lessonTitle || opening,
    sourceLessonId: input.sourceLessonId ?? null,
    planWhy: tip,
  }

  return {
    puzzle,
    tip,
    rewardLine,
    quota,
    message: `Unique ${phase} quiz from your position · ${opening}`,
  }
}
