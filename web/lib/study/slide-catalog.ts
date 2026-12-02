import { TOURNAMENT_SLIDE_CATALOG } from '@/lib/books/tournament-slides'
import { REASSESS_SLIDE_CATALOG } from '@/lib/books/reassess-slides'
import { CURATED_SLIDES } from '@/lib/books/curated-essentials'
import type { SlideCurriculum } from '@/lib/study/slide-curriculum'

/** Hand-authored / book-enriched decks first; resolveSlideCurriculum falls back to auto decks. */
export const SLIDE_CATALOG: SlideCurriculum[] = [
  ...REASSESS_SLIDE_CATALOG,
  ...TOURNAMENT_SLIDE_CATALOG,
  ...CURATED_SLIDES,
]
