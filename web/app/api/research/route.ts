import { validateFen } from '@atelier/chess'
import { requireUser } from '@/lib/current-user'
import { positionResearch, storeExplanation, storeMiddlegameIdeas } from '@/lib/jobs'
import { coachQuota } from '@/lib/research/explain'

export async function GET(request: Request) {
  const url = new URL(request.url)
  const fen = url.searchParams.get('fen') ?? ''
  const intent = url.searchParams.get('intent')
  if (intent === 'quota') {
    const user = await requireUser()
    return Response.json({ quota: coachQuota(user.id) })
  }
  if (!validateFen(fen)) return Response.json({ error: 'That position is not legal.' }, { status: 400 })
  try {
    const research = await positionResearch(validateFen(fen)!)
    return Response.json(research)
  } catch {
    // Last resort: never 500 the masters panel — empty payload keeps the UI stable.
    return Response.json({
      explorer: { opening: null, eco: null, white: 0, draws: 0, black: 0, moves: [], games: [] },
      engine: null,
      explanation: '',
    })
  }
}

export async function POST(request: Request) {
  const user = await requireUser()
  const body = await request.json() as {
    fen?: string
    sans?: string[]
    intent?: 'explain' | 'middlegame'
    opening?: string
    event?: string
    candidates?: string[]
  }
  const fen = body.fen ? validateFen(body.fen) : null
  if (!fen) return Response.json({ error: 'That position is not legal.' }, { status: 400 })
  const sans = (body.sans ?? []).filter((san) => typeof san === 'string').slice(0, 80)

  if (body.intent === 'middlegame') {
    const research = await storeMiddlegameIdeas({
      fen,
      userId: user.id,
      sans,
      opening: body.opening,
      event: body.event,
      candidates: (body.candidates ?? []).filter((san) => typeof san === 'string').slice(0, 32),
    })
    return Response.json(research)
  }

  const research = await storeExplanation(fen, user.id, sans)
  return Response.json({ ...research, quota: coachQuota(user.id) })
}
