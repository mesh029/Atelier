/**
 * Reassess slide decks — prose chunks from book-enriched copy → board → puzzles → done.
 * Prefer generated decks when EPUB prose cache is present.
 */
import type { SlideCurriculum, ChapterSlide } from '@/lib/study/slide-curriculum'
import { getReassessExamples } from '@/lib/books/reassess-examples'
import { proseSlidesFromCopy } from '@/lib/study/slide-curriculum'

function deckForExample(example: {
  title: string
  matchTitles: string[]
  copy: string
  takeaway: string
}): SlideCurriculum {
  const prose = proseSlidesFromCopy(example.copy, {
    eyebrow: 'SILMAN',
    title: example.title.split('—')[0]?.trim() || example.title,
  })
  const slides: ChapterSlide[] = [
    ...(prose.length
      ? prose.slice(0, 4)
      : [{
        id: 'intro',
        kind: 'prose' as const,
        eyebrow: 'SILMAN',
        title: example.title,
        body: example.copy.slice(0, 900) || 'Study the imbalances on the board.',
      }]),
    {
      id: 'board-1',
      kind: 'board',
      eyebrow: 'BOARD UNLOCKED',
      title: 'Follow the diagram',
      body: 'Step the annotated line. Every note is tied to a ply — talk to the board the way Silman asks.',
      requireBoardComplete: true,
    },
    {
      id: 'puzzle-1',
      kind: 'puzzle',
      eyebrow: 'PUZZLES',
      title: 'Prove the imbalance',
      body: 'Solve the quizzes grown from this chapter. Wrong tries unlock a free tip; clear the required set to continue.',
      requirePuzzleVisit: true,
      requirePuzzleSolves: 3,
    },
    {
      id: 'takeaway',
      kind: 'prose',
      eyebrow: 'BIG IDEA',
      title: 'What to keep',
      body: example.takeaway,
    },
    {
      id: 'done',
      kind: 'prose',
      eyebrow: 'CHAPTER COMPLETE',
      title: 'You finished the slides',
      body: 'Reading, board, and quizzes are done. Mark studied or continue to the next imbalance.',
    },
  ]
  return {
    id: `reassess:${example.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}`,
    match: example.matchTitles.map((m) => m.replace(/%/g, '')),
    book: 'reassess',
    title: example.title,
    slides,
  }
}

export const REASSESS_SLIDE_CATALOG: SlideCurriculum[] = getReassessExamples().map(deckForExample)
