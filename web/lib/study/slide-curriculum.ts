/**
 * Slide-first chapter curriculum.
 * A chapter ends when the learner finishes every slide and unlocks every board module —
 * not when the moves on the board run out.
 */
import type { LessonSummary } from '@atelier/chess'
import { cleanChapterIntro, proseHasMoveNotation, stripMoveNotation } from '@/lib/study/reader-copy'

export type SlideKind = 'prose' | 'board' | 'puzzle'

export type ChapterSlide = {
  id: string
  kind: SlideKind
  /** Short label in the slide chrome */
  eyebrow?: string
  title: string
  /** Author / teaching paragraph(s) for this slide */
  body: string
  /** Optional takeaway callout on this slide */
  takeaway?: string
  /**
   * Board modules only: when true, Next advances the board first;
   * after the mainline ends (or learner taps Continue reading), Next goes to the next slide.
   */
  requireBoardComplete?: boolean
  /**
   * Puzzle modules only: when true, Next waits until the learner opens the
   * chapter puzzle set (or taps Continue reading) before advancing.
   */
  requirePuzzleVisit?: boolean
  /**
   * Puzzle modules only: minimum chapter puzzles that must be solved
   * before the module counts as complete (defaults to min(3, set size)).
   */
  requirePuzzleSolves?: number
}

export type SlideCurriculum = {
  id: string
  /** Match lesson titles (case-insensitive substring or exact) */
  match: string[]
  book: 'tournament' | 'reassess' | 'mco' | 'games'
  title: string
  slides: ChapterSlide[]
}

export function findSlideCurriculum(lesson: LessonSummary | null | undefined, catalog: SlideCurriculum[]) {
  if (!lesson) return null
  const hay = `${lesson.title} ${lesson.subtitle}`.toLowerCase()
  return catalog.find((entry) => entry.match.some((pattern) => hay.includes(pattern.toLowerCase()))) ?? null
}

/** Split long author copy into readable prose slides (fallback for books without a hand-authored deck). */
export function proseSlidesFromCopy(copy: string, opts?: { eyebrow?: string; title?: string }) {
  const cleaned = cleanChapterIntro(copy)
  if (!cleaned) return [] as ChapterSlide[]
  const chunks = cleaned
    .split(/(?<=[.!?])\s+(?=[A-Z“"])/)
    .map((part) => part.trim())
    .filter((part) => part.length > 40)
  // Merge tiny leftovers into neighbors; target ~2–3 sentences per slide.
  const slides: string[] = []
  let buf = ''
  for (const chunk of chunks.length ? chunks : [cleaned]) {
    if (!buf) buf = chunk
    else if ((buf + ' ' + chunk).length < 320) buf = `${buf} ${chunk}`
    else {
      slides.push(buf)
      buf = chunk
    }
  }
  if (buf) slides.push(buf)
  return slides.map((body, index) => ({
    id: `prose-${index + 1}`,
    kind: 'prose' as const,
    eyebrow: opts?.eyebrow || 'READ',
    title: index === 0 ? (opts?.title || 'Before the board') : `Continue · ${index + 1}`,
    body,
  }))
}

function sanitizePreBoardProse(slide: ChapterSlide): ChapterSlide | 'defer' {
  if (slide.kind !== 'prose') return slide
  const dirtyBody = proseHasMoveNotation(slide.body)
  const dirtyTitle = proseHasMoveNotation(slide.title)
  if (!dirtyBody && !dirtyTitle) return slide
  const body = stripMoveNotation(slide.body)
  const title = stripMoveNotation(slide.title) || slide.title
  if (body.length >= 48) return { ...slide, title, body }
  return 'defer'
}

/**
 * Pre-board prose must stay idea-first. Strip SANs; if a slide becomes empty after
 * stripping, park it after the first board module so the moves meet the board.
 */
export function ensureBoardBeforeMoveProse(curriculum: SlideCurriculum): SlideCurriculum {
  const boardIndex = curriculum.slides.findIndex((slide) => slide.kind === 'board')
  if (boardIndex < 0) {
    return {
      ...curriculum,
      slides: curriculum.slides.map((slide) => {
        const next = sanitizePreBoardProse(slide)
        return next === 'defer' ? { ...slide, body: stripMoveNotation(slide.body) || slide.body } : next
      }),
    }
  }

  const before = curriculum.slides.slice(0, boardIndex)
  const board = curriculum.slides[boardIndex]!
  const after = curriculum.slides.slice(boardIndex + 1)

  const cleanBefore: ChapterSlide[] = []
  const deferred: ChapterSlide[] = []

  for (const slide of before) {
    const next = sanitizePreBoardProse(slide)
    if (next === 'defer') deferred.push(slide)
    else cleanBefore.push(next)
  }

  return {
    ...curriculum,
    slides: [...cleanBefore, board, ...deferred, ...after],
  }
}

/** Default curriculum: prose from copy → board module → takeaway slide. */
export function autoSlideCurriculum(lesson: LessonSummary): SlideCurriculum {
  const prose = proseSlidesFromCopy(lesson.copy || '', {
    eyebrow: 'CHAPTER',
    title: 'Author notes',
  })
  const slides: ChapterSlide[] = [
    ...(prose.length
      ? prose
      : [{
          id: 'prose-1',
          kind: 'prose' as const,
          eyebrow: 'CHAPTER',
          title: lesson.title,
          body: cleanChapterIntro(lesson.copy || '') || 'Read carefully, then unlock the board when you are ready.',
        }]),
    {
      id: 'board-1',
      kind: 'board',
      eyebrow: 'BOARD',
      title: 'On the board',
      body: 'The board is unlocked. Step the line, try ideas, and listen to the notes. When you finish the moves — or you have the idea — continue to the closing slides.',
      requireBoardComplete: true,
    },
    {
      id: 'puzzle-1',
      kind: 'puzzle',
      eyebrow: 'PUZZLES',
      title: 'Chapter puzzles unlocked',
      body: 'Prove the chapter idea on the board. Solve the required quizzes from this chapter — wrong tries unlock a tip; finishing unlocks the rest of the chapter.',
      requirePuzzleVisit: true,
      requirePuzzleSolves: 3,
    },
  ]
  if (lesson.takeaway?.trim()) {
    slides.push({
      id: 'takeaway',
      kind: 'prose',
      eyebrow: 'BIG IDEA',
      title: 'What to keep',
      body: lesson.takeaway.trim(),
    })
  }
  slides.push({
    id: 'done',
    kind: 'prose',
    eyebrow: 'CHAPTER COMPLETE',
    title: 'You finished the slides',
    body: 'You passed the reading slides, unlocked the board, and solved the chapter quizzes. Mark the chapter studied, or move to the next one.',
  })
  return {
    id: `auto:${lesson.id}`,
    match: [lesson.title],
    book: 'mco',
    title: lesson.title,
    slides,
  }
}

/** Insert a gated puzzle module after the first board if the deck lacks one. */
export function ensurePuzzleModule(curriculum: SlideCurriculum): SlideCurriculum {
  if (curriculum.slides.some((slide) => slide.kind === 'puzzle')) return curriculum
  const boardIndex = curriculum.slides.findIndex((slide) => slide.kind === 'board')
  const insertAt = boardIndex >= 0 ? boardIndex + 1 : Math.max(1, curriculum.slides.length - 1)
  const puzzleSlide: ChapterSlide = {
    id: 'puzzle-1',
    kind: 'puzzle',
    eyebrow: 'PUZZLES',
    title: 'Chapter puzzles unlocked',
    body: 'Prove the chapter idea on the board. Solve the required quizzes — wrong tries unlock a tip; finishing unlocks the rest of the chapter.',
    requirePuzzleVisit: true,
    requirePuzzleSolves: 3,
  }
  const slides = [...curriculum.slides]
  slides.splice(insertAt, 0, puzzleSlide)
  return { ...curriculum, slides }
}

export function resolveSlideCurriculum(
  lesson: LessonSummary | null | undefined,
  catalog: SlideCurriculum[],
): SlideCurriculum | null {
  if (!lesson) return null
  const raw = findSlideCurriculum(lesson, catalog) || autoSlideCurriculum(lesson)
  return ensurePuzzleModule(ensureBoardBeforeMoveProse(raw))
}

export function boardModuleIds(curriculum: SlideCurriculum) {
  return curriculum.slides.filter((slide) => slide.kind === 'board').map((slide) => slide.id)
}

export function puzzleModuleIds(curriculum: SlideCurriculum) {
  return curriculum.slides.filter((slide) => slide.kind === 'puzzle').map((slide) => slide.id)
}

export function isChapterSlidesComplete(opts: {
  curriculum: SlideCurriculum
  slideIndex: number
  unlockedBoardIds: string[]
  visitedPuzzleIds?: string[]
  /** True when the puzzle module's solve quota is met (or no puzzle slides). */
  puzzleModuleComplete?: boolean
}) {
  const last = opts.curriculum.slides.length - 1
  if (opts.slideIndex < last) return false
  const boardsOk = boardModuleIds(opts.curriculum).every((id) => opts.unlockedBoardIds.includes(id))
  const puzzleSlides = puzzleModuleIds(opts.curriculum)
  if (!puzzleSlides.length) return boardsOk
  const visitedOk = puzzleSlides.every((id) => (opts.visitedPuzzleIds || []).includes(id))
  const solvedOk = Boolean(opts.puzzleModuleComplete)
  return boardsOk && visitedOk && solvedOk
}
