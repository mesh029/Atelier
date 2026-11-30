/**
 * Slide-first chapter curriculum.
 * A chapter ends when the learner finishes every slide and unlocks every board module —
 * not when the moves on the board run out.
 */
import type { LessonSummary } from '@atelier/chess'
import { cleanChapterIntro } from '@/lib/study/reader-copy'

export type SlideKind = 'prose' | 'board'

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
          body: lesson.copy?.trim() || 'Read carefully, then unlock the board when you are ready.',
        }]),
    {
      id: 'board-1',
      kind: 'board',
      eyebrow: 'BOARD',
      title: 'On the board',
      body: 'The board is unlocked. Step the line, try ideas, and listen to the notes. When you finish the moves — or you have the idea — continue to the closing slides.',
      requireBoardComplete: true,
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
    body: 'You have passed every reading slide and unlocked the board module. Mark the chapter studied, or move to the next one.',
  })
  return {
    id: `auto:${lesson.id}`,
    match: [lesson.title],
    book: 'mco',
    title: lesson.title,
    slides,
  }
}

export function resolveSlideCurriculum(
  lesson: LessonSummary | null | undefined,
  catalog: SlideCurriculum[],
): SlideCurriculum | null {
  if (!lesson) return null
  return findSlideCurriculum(lesson, catalog) || autoSlideCurriculum(lesson)
}

export function boardModuleIds(curriculum: SlideCurriculum) {
  return curriculum.slides.filter((slide) => slide.kind === 'board').map((slide) => slide.id)
}

export function isChapterSlidesComplete(opts: {
  curriculum: SlideCurriculum
  slideIndex: number
  unlockedBoardIds: string[]
}) {
  const last = opts.curriculum.slides.length - 1
  if (opts.slideIndex < last) return false
  const needed = boardModuleIds(opts.curriculum)
  return needed.every((id) => opts.unlockedBoardIds.includes(id))
}
