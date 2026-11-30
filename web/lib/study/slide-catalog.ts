import { TOURNAMENT_SLIDE_CATALOG } from '@/lib/books/tournament-slides'
import type { SlideCurriculum } from '@/lib/study/slide-curriculum'

/** Hand-authored decks first; resolveSlideCurriculum falls back to auto decks for other chapters. */
export const SLIDE_CATALOG: SlideCurriculum[] = [
  ...TOURNAMENT_SLIDE_CATALOG,
]
