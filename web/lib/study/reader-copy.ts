import type { Session } from '@atelier/chess'
import { currentNode, visibleLine } from '@atelier/chess'

const SAN_TOKEN = String.raw`[NBRQK]?[a-h]?[1-8]?x?[a-h][1-8](?:=[NBRQ])?[+#?!]*`
const NUMBERED_MOVE = new RegExp(String.raw`\b\d+\s*(?:\.+|…)\s*(?:\.\.\.\s*)?${SAN_TOKEN}`, 'gi')
const ELLIPSIS_MOVE = new RegExp(String.raw`(?:\.\.\.|…)\s*${SAN_TOKEN}`, 'g')
const BARE_SAN = new RegExp(String.raw`\b${SAN_TOKEN}(?=\b)`, 'g')

/** True when text dumps concrete SAN / move numbers (belongs on the board, not in pre-board slides). */
export function proseHasMoveNotation(text: string) {
  const t = text || ''
  const hit = (re: RegExp) => {
    const ok = re.test(t)
    re.lastIndex = 0
    return ok
  }
  return hit(NUMBERED_MOVE) || hit(ELLIPSIS_MOVE) || hit(BARE_SAN) || /\bO-O(?:-O)?\b/.test(t)
}

/**
 * Remove concrete move notation from reading prose.
 * Ideas stay; SANs and move lists belong on the unlocked board.
 */
export function stripMoveNotation(text: string) {
  let t = text || ''
  t = t.replace(NUMBERED_MOVE, '')
  t = t.replace(ELLIPSIS_MOVE, '')
  t = t.replace(BARE_SAN, '')
  t = t.replace(/\bO-O(?:-O)?\b/g, '')
  // Leftover black-move numbers after SAN removal (23… / 23...), not sentence digits like "Game 8."
  t = t.replace(/\b\d+\s*(?:…|\.\.\.)(?=\s|$|[,;.!?])/g, '')
  t = t.replace(/[–—-]{2,}/g, '')
  t = t.replace(/\(\s*[;,]?[–—-]*\s*\)/g, '')
  t = t.replace(/\s+([,;.!?])/g, '$1')
  t = t.replace(/,\s*,+/g, ',')
  t = t.replace(/\s{2,}/g, ' ')
  t = t.replace(/^\s*[,;.—–-]+\s*/g, '')
  t = t.replace(/\s*[,;.—–-]+\s*$/g, '')
  return t.trim()
}

/** Strip redundant “Before the moves / Chapter intro” labels from stored shelf copy. */
export function cleanChapterIntro(copy: string) {
  return stripMoveNotation(
    copy
      .replace(/^\s*(?:before the moves|chapter intro)\s*[:—–-]\s*/i, '')
      .replace(/\s+/g, ' ')
      .trim(),
  )
}

/** Prefer one clean paragraph — drop duplicated intro/root jam. */
export function preferCleanIntro(copy: string, rootComment: string) {
  const a = cleanChapterIntro(copy)
  const b = cleanChapterIntro(rootComment)
  if (!a) return b
  if (!b) return a
  if (a.includes(b.slice(0, 40)) || b.includes(a.slice(0, 40))) {
    // Same idea twice — keep the clearer shelf copy when similar length, else the longer teaching note.
    return a.length >= b.length * 0.7 ? a : b
  }
  // Distinct: lead with shelf intro (how to read the diagram), skip jammed root duplicate.
  return a
}

/** True when root note is basically the same as the chapter intro (avoid double-print). */
export function rootEchoesIntro(copy: string, rootComment: string) {
  const a = cleanChapterIntro(copy)
  const b = rootComment.replace(/\s+/g, ' ').trim()
  if (!a || !b) return !b
  if (a === b) return true
  return a.includes(b.slice(0, Math.min(48, b.length))) || b.includes(a.slice(0, Math.min(48, a.length)))
}

function sanitize(text: string) {
  return text
    .replace(/\s*\[%(?:cal|csl)[^\]]*\]/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Walk back along the visible line for the last authored teaching sentence. */
export function lastAuthorNote(session: Session) {
  const line = visibleLine(session)
  for (let i = line.length - 1; i >= 0; i -= 1) {
    const text = sanitize(line[i]?.comment || '')
    if (text) return text
  }
  const root = session.tree.nodes[session.tree.rootId]
  return sanitize(root?.comment || '')
}

export function studyReaderPayload(opts: {
  session: Session
  lessonCopy?: string
  lessonTakeaway?: string
  ply: number
  previousSan?: string | null
  previewText?: string | null
}) {
  const node = currentNode(opts.session)
  const positionNote = sanitize(node.comment || '')
  const extraNotes = (node.notes || []).map((n) => sanitize(n.text || '')).filter(Boolean)
  const combined = [...new Set([positionNote, ...extraNotes].filter(Boolean))].join(' ').trim()

  const chapterIntro = cleanChapterIntro(opts.lessonCopy || '')
  const takeaway = opts.lessonTakeaway?.trim() || null

  if (opts.previewText?.trim()) {
    return {
      eyebrow: 'COACH PLAN',
      body: opts.previewText.trim(),
      kind: 'preview' as const,
      takeaway: null as string | null,
      chapterIntro: chapterIntro || null,
      chapterTakeaway: takeaway,
    }
  }

  if (opts.ply <= 0) {
    // Chapter intro is shown in its own persistent panel. At ply 0, prefer a
    // distinct root teaching note; otherwise nudge the student to read the intro.
    const rootDistinct = positionNote && !rootEchoesIntro(chapterIntro, positionNote)
      ? positionNote
      : ''
    return {
      eyebrow: 'BEFORE THE MOVES',
      body: rootDistinct
        || (chapterIntro
          ? 'Read the chapter intro above — then press Next to start the moves.'
          : 'Look at the board. Name the imbalance, then press Next.'),
      kind: 'intro' as const,
      takeaway: chapterIntro ? null : takeaway,
      chapterIntro: chapterIntro || null,
      chapterTakeaway: takeaway,
    }
  }

  if (combined) {
    return {
      eyebrow: opts.previousSan ? `AFTER ${opts.previousSan}` : 'THIS MOVE',
      body: combined,
      kind: 'note' as const,
      takeaway: null as string | null,
      chapterIntro: chapterIntro || null,
      chapterTakeaway: takeaway,
    }
  }

  // Silent ply — keep the story alive instead of “No note…”.
  // Never re-print the chapter intro here; it already lives in the intro panel.
  const prior = lastAuthorNote(opts.session)
  if (prior && !rootEchoesIntro(chapterIntro, prior)) {
    return {
      eyebrow: opts.previousSan ? `AFTER ${opts.previousSan}` : 'KEEP GOING',
      body: `Hold that idea: ${prior}`,
      kind: 'bridge' as const,
      takeaway: null as string | null,
      chapterIntro: chapterIntro || null,
      chapterTakeaway: takeaway,
    }
  }

  return {
    eyebrow: opts.previousSan ? `AFTER ${opts.previousSan}` : 'LOOK AT THE BOARD',
    body: chapterIntro
      ? 'Keep the chapter intro in mind. Press Next when you’re ready for the next idea.'
      : 'Watch the pieces. Press Next when you’re ready for the next idea.',
    kind: 'bridge' as const,
    takeaway: null as string | null,
    chapterIntro: chapterIntro || null,
    chapterTakeaway: takeaway,
  }
}
