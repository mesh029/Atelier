import Groq from 'groq-sdk'
import { Chess } from 'chess.js'
import { validateFen, type AnnotationColor, type AnnotationSymbol, type EngineReport, type Square } from '@atelier/chess'
import { buildTheoryMoves, isEarlyRimPawn } from '@/lib/research/theory-moves'
import { fetchMiddlegameSources, type PlanSourceSnippet } from '@/lib/research/middlegame-sources'
import type { MiddlegamePlan, PlanVariation } from '@/lib/research/plan-types'
import type { ExplorerSummary } from '@/lib/research/sources'

export type { MiddlegamePlan, PlanVariation }
export type MiddlegameIdea = MiddlegamePlan

const HOUR = 60 * 60 * 1000
export const COACH_HOURLY_LIMIT = 20
const WARN_AT = 16

const calls = new Map<string, number[]>()

export type CoachQuota = {
  used: number
  limit: number
  remaining: number
  warn: boolean
  blocked: boolean
  resetsInMs: number
}

function recentCalls(userId: string) {
  const now = Date.now()
  const recent = (calls.get(userId) ?? []).filter((time) => now - time < HOUR)
  calls.set(userId, recent)
  return recent
}

export function coachQuota(userId: string): CoachQuota {
  const recent = recentCalls(userId)
  const used = recent.length
  const oldest = recent[0]
  const resetsInMs = oldest ? Math.max(0, HOUR - (Date.now() - oldest)) : 0
  return {
    used,
    limit: COACH_HOURLY_LIMIT,
    remaining: Math.max(0, COACH_HOURLY_LIMIT - used),
    warn: used >= WARN_AT && used < COACH_HOURLY_LIMIT,
    blocked: used >= COACH_HOURLY_LIMIT,
    resetsInMs,
  }
}

function consume(userId: string): { ok: boolean; quota: CoachQuota } {
  const quota = coachQuota(userId)
  if (quota.blocked) return { ok: false, quota }
  const recent = recentCalls(userId)
  recent.push(Date.now())
  calls.set(userId, recent)
  return { ok: true, quota: coachQuota(userId) }
}

/** Shared coach/quiz craft bucket (20/hour). */
export function consumeCoach(userId: string) {
  return consume(userId)
}

type PlanArrow = { from: Square; to: Square; color: AnnotationColor }
type PlanMark = { square: Square; color: AnnotationColor; symbol: AnnotationSymbol }

export async function explainPosition(input: {
  userId: string
  fen: string
  sans: string[]
  explorer: ExplorerSummary
  engine: EngineReport
}) {
  if (!process.env.GROQ_API_KEY) {
    return { text: '', unavailable: 'Add GROQ_API_KEY on the server to enable coach notes.', quota: coachQuota(input.userId) }
  }
  const gate = consume(input.userId)
  if (!gate.ok) {
    return { text: '', unavailable: `Hourly coach limit reached (${gate.quota.limit}/${gate.quota.limit}). Try again in about ${Math.ceil(gate.quota.resetsInMs / 60000) || 60} min.`, quota: gate.quota }
  }
  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })
  const model = process.env.GROQ_TEXT_MODEL || 'llama-3.3-70b-versatile'
  const completion = await groq.chat.completions.create({
    model,
    temperature: 0.2,
    messages: [
      {
        role: 'system',
        content: 'Explain the middlegame plans for both sides in under 160 words. Use only the FEN, the move list, the master statistics, and the engine report. Do not invent a different best move. If engine.bestSan is null, do not name a best move. Mention pawn breaks only when a pawn move appears in explorer.moves or the move list.',
      },
      { role: 'user', content: JSON.stringify({ fen: input.fen, moves: input.sans, explorer: input.explorer, engine: input.engine }) },
    ],
  })
  const text = completion.choices[0]?.message?.content?.trim() ?? ''
  const foreignFen = text.match(/\b(?:[rnbqkpRNBQKP1-8]+\/){7}[rnbqkpRNBQKP1-8]+\b/)
  if (foreignFen && validateFen(`${foreignFen[0]} w - - 0 1`) && !input.fen.startsWith(foreignFen[0])) {
    return { text: '', unavailable: 'The coach note was discarded because it described a different position.', quota: gate.quota }
  }
  return { text, unavailable: '', quota: gate.quota }
}

const ARROW_SCHEMA = {
  type: 'array',
  maxItems: 4,
  items: {
    type: 'object',
    additionalProperties: false,
    required: ['from', 'to', 'color'],
    properties: {
      from: { type: 'string' },
      to: { type: 'string' },
      color: { type: 'string', enum: ['gold', 'blue', 'coral'] },
    },
  },
} as const

const MARK_SCHEMA = {
  type: 'array',
  maxItems: 3,
  items: {
    type: 'object',
    additionalProperties: false,
    required: ['square', 'color', 'symbol'],
    properties: {
      square: { type: 'string' },
      color: { type: 'string', enum: ['gold', 'blue', 'coral'] },
      symbol: { type: 'string', enum: ['circle', 'good', 'question', 'x'] },
    },
  },
} as const

const PLAN_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['ideas'],
  properties: {
    ideas: {
      type: 'array',
      minItems: 1,
      maxItems: 3,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'plan', 'why', 'plain', 'detail', 'themes', 'line', 'arrows', 'marks', 'variations', 'sourceTitle'],
        properties: {
          title: { type: 'string' },
          plan: { type: 'string' },
          why: { type: 'string' },
          plain: { type: 'string' },
          detail: { type: 'string' },
          themes: { type: 'array', items: { type: 'string' }, maxItems: 4 },
          line: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 8 },
          arrows: ARROW_SCHEMA,
          marks: MARK_SCHEMA,
          variations: {
            type: 'array',
            minItems: 1,
            maxItems: 3,
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['label', 'note', 'line', 'arrows', 'marks'],
              properties: {
                label: { type: 'string' },
                note: { type: 'string' },
                line: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 8 },
                arrows: ARROW_SCHEMA,
                marks: MARK_SCHEMA,
              },
            },
          },
          sourceTitle: { type: 'string' },
        },
      },
    },
  },
} as const

/** Middlegame plans: multi-move ideas grounded in Wikipedia + board illustrations. */
export async function middlegameIdeas(input: {
  userId: string
  fen: string
  sans: string[]
  opening?: string
  event?: string
  candidates: string[]
  explorer: ExplorerSummary
  engine: EngineReport
}) {
  const quotaPeek = coachQuota(input.userId)
  if (!process.env.GROQ_API_KEY) {
    return { text: '', ideas: [] as MiddlegameIdea[], sources: [] as PlanSourceSnippet[], unavailable: 'Add GROQ_API_KEY to unlock middlegame ideas.', quota: quotaPeek }
  }
  const gate = consume(input.userId)
  if (!gate.ok) {
    return {
      text: '',
      ideas: [] as MiddlegameIdea[],
      sources: [] as PlanSourceSnippet[],
      unavailable: `Hourly coach limit reached (${gate.quota.limit}/${gate.quota.limit}). Ideas unlock again in about ${Math.ceil(gate.quota.resetsInMs / 60000) || 60} min.`,
      quota: gate.quota,
    }
  }

  const allowed = buildTheoryMoves(input.fen, input.explorer, input.engine, input.candidates)

  if (!allowed.length) {
    return { text: '', ideas: [], sources: [], unavailable: 'No master or engine moves to ground plans in.', quota: gate.quota }
  }

  const opening = input.opening || input.explorer.opening || 'Unknown opening'
  const sources = await fetchMiddlegameSources({ opening, eco: input.explorer.eco })
  const masterMoves = (input.explorer.moves ?? []).map((move) => ({
    san: move.san,
    games: move.white + move.draws + move.black,
  }))

  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })
  const model = process.env.GROQ_TEXT_MODEL || 'openai/gpt-oss-120b'
  const messages = [
    {
      role: 'system' as const,
      content: [
        'You are a serious chess coach for a practical study app (think Chess.com / Lichess lessons), not a random move generator.',
        'This is chess: use REAL opening/middlegame theory for the given position. Prefer moves that appear in masterDatabaseMoves (sorted by popularity) or engineBest.',
        'FORBIDDEN: inventing early rim pawn lunges (a3, a4, h3, h4, a6, h6, etc.) unless that exact SAN is already in masterDatabaseMoves.',
        'FORBIDDEN: treating “any legal move” as a plan. a3/a4-style moves are almost never a middlegame plan.',
        'Each idea is a proven plan type: pawn break, piece improvement, minority attack, central clamp, kingside attack, exchange sacrifice — grounded in the sources when possible.',
        'plain is the MOST IMPORTANT student-facing field: 2–4 short sentences in everyday English. Explain what the highlighted arrows/moves are doing and why a club player should care. No dense jargon. Talk like a coach beside the board (“You want to open the c-file…”, “Black’s knight is heading for d4…”). Use the source extracts when they help.',
        'why is one short sentence. plan is a compact summary. detail is optional deeper notes (structure, replies, goal) for advanced readers.',
        'variation.note must also be plain English: what that alternate line changes for the student.',
        'themes are short tags like "pawn break", "minority attack", "outpost", "king hunt".',
        'line is a MAIN illustrative sequence (4–8 plies). variations are 2–3 REAL alternate ways to pursue the SAME plan.',
        'Every line[0] and variation.line[0] MUST be copied exactly from theoryFirstMoves. Later moves must stay legal from the FEN.',
        'Prefer the highest-traffic master moves first. If engineBest is set, at least one idea may start with it when it makes sense.',
        'arrows: 2–4 squares showing the break or piece path. sourceTitle should match a provided source when possible.',
        'Return JSON only matching the schema.',
      ].join(' '),
    },
    {
      role: 'user' as const,
      content: JSON.stringify({
        opening,
        eco: input.explorer.eco || '',
        event: input.event || '',
        fen: input.fen,
        movesPlayed: input.sans,
        masterDatabaseMoves: masterMoves.slice(0, 8),
        theoryFirstMoves: allowed,
        engineBest: input.engine.bestSan,
        sources: sources.map((source) => ({ title: source.title, url: source.url, extract: source.text })),
      }),
    },
  ]

  let raw = ''
  try {
    const completion = await groq.chat.completions.create({
      model,
      temperature: 0.25,
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: 'middlegame_plans',
          strict: true,
          schema: PLAN_SCHEMA,
        },
      },
      messages,
    })
    raw = completion.choices[0]?.message?.content?.trim() ?? ''
  } catch {
    const completion = await groq.chat.completions.create({
      model,
      temperature: 0.25,
      response_format: { type: 'json_object' },
      messages,
    })
    raw = completion.choices[0]?.message?.content?.trim() ?? ''
  }

  const ideas = normalizePlans(raw, input.fen, allowed, sources)
  const text = ideas.map((idea) => `${idea.title}: ${idea.plan}`).join('\n')
  return {
    text,
    ideas,
    sources,
    unavailable: ideas.length ? '' : 'No playable middlegame plans were returned.',
    quota: gate.quota,
  }
}

function isSquareName(value: string): value is Square {
  return /^[a-h][1-8]$/.test(value)
}

function isColor(value: string): value is AnnotationColor {
  return value === 'gold' || value === 'blue' || value === 'coral'
}

function isSymbol(value: string): value is AnnotationSymbol {
  return value === 'circle' || value === 'good' || value === 'question' || value === 'x'
}

function validateLine(fen: string, line: string[]): { sans: string[]; arrows: PlanArrow[] } | null {
  const game = new Chess(fen)
  const sans: string[] = []
  const arrows: PlanArrow[] = []
  for (const raw of line) {
    const san = String(raw || '').trim()
    if (!san) return null
    let played
    try {
      played = game.move(san)
    } catch {
      played = null
    }
    if (!played) return null
    sans.push(played.san)
    if (isSquareName(played.from) && isSquareName(played.to)) {
      arrows.push({ from: played.from, to: played.to, color: 'gold' })
    }
  }
  return sans.length ? { sans, arrows } : null
}

function parseArrows(raw: Array<{ from?: string; to?: string; color?: string }> | undefined, fallback: PlanArrow[] = []): PlanArrow[] {
  const parsed = (raw ?? [])
    .map((arrow) => {
      const from = String(arrow.from || '')
      const to = String(arrow.to || '')
      const color = String(arrow.color || 'blue')
      if (!isSquareName(from) || !isSquareName(to) || !isColor(color)) return null
      return { from, to, color }
    })
    .filter((arrow): arrow is PlanArrow => Boolean(arrow))
  return (parsed.length ? parsed : fallback).slice(0, 4)
}

function parseMarks(raw: Array<{ square?: string; color?: string; symbol?: string }> | undefined): PlanMark[] {
  return (raw ?? [])
    .map((mark) => {
      const square = String(mark.square || '')
      const color = String(mark.color || 'coral')
      const symbol = String(mark.symbol || 'circle')
      if (!isSquareName(square) || !isColor(color) || !isSymbol(symbol)) return null
      return { square, color, symbol }
    })
    .filter((mark): mark is PlanMark => Boolean(mark))
    .slice(0, 3)
}

function normalizePlans(raw: string, fen: string, allowed: string[], sources: PlanSourceSnippet[]): MiddlegameIdea[] {
  const allowedSet = new Set(allowed)
  const match = raw.match(/\{[\s\S]*\}/)
  if (!match) return fallbackPlans(fen, allowed, sources)
  try {
    const parsed = JSON.parse(match[0]) as {
      ideas?: Array<{
        title?: string
        plan?: string
        why?: string
        plain?: string
        detail?: string
        themes?: string[]
        line?: string[]
        arrows?: Array<{ from?: string; to?: string; color?: string }>
        marks?: Array<{ square?: string; color?: string; symbol?: string }>
        variations?: Array<{
          label?: string
          note?: string
          line?: string[]
          arrows?: Array<{ from?: string; to?: string; color?: string }>
          marks?: Array<{ square?: string; color?: string; symbol?: string }>
        }>
        sourceTitle?: string
      }>
    }
    const ideas: MiddlegameIdea[] = []
    for (const idea of parsed.ideas ?? []) {
      const draftLine = (idea.line ?? []).map((san) => String(san).trim()).filter(Boolean)
      if (!draftLine.length || !allowedSet.has(draftLine[0]!)) continue
      const validated = validateLine(fen, draftLine)
      if (!validated) continue
      const source = sources.find((item) => item.title === idea.sourceTitle) || sources[0]
      const arrows = parseArrows(idea.arrows, validated.arrows)
      const marks = parseMarks(idea.marks)
      const plain = String(idea.plain || idea.why || idea.plan || '').trim().slice(0, 420)
      const variations: PlanVariation[] = []
      for (const [index, variation] of (idea.variations ?? []).entries()) {
        const variationLine = (variation.line ?? []).map((san) => String(san).trim()).filter(Boolean)
        if (!variationLine.length || !allowedSet.has(variationLine[0]!)) continue
        const checked = validateLine(fen, variationLine)
        if (!checked) continue
        variations.push({
          id: `v${index + 1}`,
          label: String(variation.label || `Line ${index + 1}`).trim().slice(0, 40),
          note: String(variation.note || plain || idea.plan || '').trim().slice(0, 320),
          line: checked.sans.slice(0, 8),
          arrows: parseArrows(variation.arrows, checked.arrows),
          marks: parseMarks(variation.marks),
        })
        if (variations.length >= 3) break
      }
      if (!variations.length) {
        variations.push({
          id: 'main',
          label: 'Main idea',
          note: plain,
          line: validated.sans.slice(0, 8),
          arrows,
          marks,
        })
      } else if (!variations.some((item) => item.line.join(' ') === validated.sans.slice(0, 8).join(' '))) {
        variations.unshift({
          id: 'main',
          label: 'Main idea',
          note: plain,
          line: validated.sans.slice(0, 8),
          arrows,
          marks,
        })
        if (variations.length > 3) variations.length = 3
      }
      ideas.push({
        san: validated.sans[0]!,
        title: String(idea.title || 'Middlegame plan').trim().slice(0, 56),
        why: String(idea.why || idea.plan || '').trim().slice(0, 180),
        plan: String(idea.plan || idea.why || '').trim().slice(0, 320),
        plain,
        detail: String(idea.detail || idea.plan || idea.why || '').trim().slice(0, 700),
        themes: (idea.themes ?? []).map((theme) => String(theme).trim()).filter(Boolean).slice(0, 4),
        line: validated.sans.slice(0, 8),
        arrows,
        marks,
        variations,
        source: source ? { title: source.title, url: source.url } : undefined,
      })
      if (ideas.length >= 3) break
    }
    return ideas.length ? ideas : fallbackPlans(fen, allowed, sources)
  } catch {
    return fallbackPlans(fen, allowed, sources)
  }
}

function fallbackPlans(fen: string, allowed: string[], sources: PlanSourceSnippet[]): MiddlegameIdea[] {
  const ideas: MiddlegameIdea[] = []
  const practical = allowed.filter((san) => !isEarlyRimPawn(san, fen)).slice(0, 3)
  for (const san of practical) {
    const validated = validateLine(fen, [san])
    if (!validated) continue
    const plain = `Start with ${san}. That move shows up in serious games from this position. After it, keep developing, look for a pawn break in the center, and improve your worst piece before you force anything.`
    const plan = `${san} is among the practical tries here (master database / engine).`
    ideas.push({
      san,
      title: `Main try: ${san}`,
      why: `${san} is a theory-backed way to continue from here.`,
      plan,
      plain,
      detail: `${plan} Watch how the pawn structure changes after exchanges, which minor piece gets an outpost, and whether a file opens toward either king.`,
      themes: ['theory move', 'development'],
      line: validated.sans,
      arrows: validated.arrows,
      marks: [],
      variations: [{
        id: 'main',
        label: 'Main try',
        note: plain,
        line: validated.sans,
        arrows: validated.arrows,
        marks: [],
      }],
      source: sources[0] ? { title: sources[0].title, url: sources[0].url } : undefined,
    })
  }
  return ideas
}

export async function fenFromImage(bytes: Buffer, mime: string) {
  if (!process.env.GROQ_API_KEY) return { fen: null as string | null, confidence: 0 }
  try {
    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })
    const model = process.env.GROQ_VISION_MODEL || 'meta-llama/llama-4-scout-17b-16e-instruct'
    const completion = await groq.chat.completions.create({
      model,
      temperature: 0,
      messages: [{
        role: 'user',
        content: [
          { type: 'text', text: 'Read the chess diagram. Reply with JSON only: {"fen":"<full FEN or empty>","confidence":0}. Confidence is 0 to 100. If you cannot see a board, return an empty fen and confidence 0.' },
          { type: 'image_url', image_url: { url: `data:${mime};base64,${bytes.toString('base64')}` } },
        ],
      }],
    })
    const raw = completion.choices[0]?.message?.content ?? ''
    const match = raw.match(/\{[\s\S]*\}/)
    if (!match) return { fen: null, confidence: 0 }
    const parsed = JSON.parse(match[0]) as { fen?: string; confidence?: number }
    const fen = parsed.fen ? validateFen(parsed.fen) : null
    return { fen, confidence: fen ? Math.max(0, Math.min(100, Number(parsed.confidence) || 0)) : 0 }
  } catch {
    return { fen: null, confidence: 0 }
  }
}

export async function ocrPageWithGroq(bytes: Buffer, mime: string) {
  if (!process.env.GROQ_API_KEY) return ''
  try {
    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })
    const model = process.env.GROQ_VISION_MODEL || 'meta-llama/llama-4-scout-17b-16e-instruct'
    const completion = await groq.chat.completions.create({
      model,
      temperature: 0,
      messages: [{
        role: 'user',
        content: [
          {
            type: 'text',
            text: 'Transcribe this chess book page. Keep move notation, variation parentheses, and comments. Preserve [%cal] and [%csl] markup if visible. Return plain text only. Do not invent moves that are not on the page.',
          },
          { type: 'image_url', image_url: { url: `data:${mime};base64,${bytes.toString('base64')}` } },
        ],
      }],
    })
    return completion.choices[0]?.message?.content?.trim() ?? ''
  } catch {
    return ''
  }
}
