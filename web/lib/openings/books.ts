import type { LessonSummary } from '@atelier/chess'
import { isStudyChapter, topicIdForLesson, type OpeningTopicId } from '@/lib/openings/topics'

/** Authored curriculum books only — never games or imports. */
export type StudyBookId = 'mco' | 'reassess' | 'tournament'

/** Top-level shelf lanes — keep book content apart from games. */
export type StudyLaneId = 'books' | 'puzzles' | 'games' | 'lichess'

export type ChapterKind = 'book-chapter' | 'model-game' | 'imported-game'

export type StudyBook = {
  id: StudyBookId
  name: string
  short: string
  blurb: string
  order: number
}

export type StudyLane = {
  id: StudyLaneId
  name: string
  short: string
  blurb: string
  order: number
}

export const STUDY_BOOKS: StudyBook[] = [
  {
    id: 'mco',
    name: 'Modern Chess Openings',
    short: 'MCO',
    blurb: 'Opening repertoires from MCO-15 — pick an opening, then a chapter.',
    order: 0,
  },
  {
    id: 'reassess',
    name: 'How to Reassess Your Chess',
    short: 'Reassess',
    blurb: 'Silman imbalances — strategy chapters, separate from repertoire drills.',
    order: 1,
  },
  {
    id: 'tournament',
    name: 'Training for the Tournament Player',
    short: 'Tournament',
    blurb: 'Dvoretsky & Yusupov — analysing your games, diagnosis, and plateau work.',
    order: 2,
  },
]

/** Shelf top row: Books · Puzzles · Games · Your Lichess. */
export const STUDY_LANES: StudyLane[] = [
  {
    id: 'books',
    name: 'Books',
    short: 'Books',
    blurb: 'MCO, Reassess, and Tournament Player — authored chapter work.',
    order: 0,
  },
  {
    id: 'puzzles',
    name: 'Chapter puzzles',
    short: 'Puzzles',
    blurb: 'Test what you learned — Reassess, Tournament, and MCO chapter ideas, with chapter hints.',
    order: 1,
  },
  {
    id: 'games',
    name: 'Model games',
    short: 'Games',
    blurb: 'Annotated model games that show plans surviving the opening.',
    order: 2,
  },
  {
    id: 'lichess',
    name: 'Your Lichess games',
    short: 'Lichess',
    blurb: 'Recent games from your account — practice, not curriculum.',
    order: 3,
  },
]

function haystack(lesson: LessonSummary) {
  return `${lesson.id} ${lesson.title} ${lesson.subtitle} ${lesson.copy}`.toLowerCase()
}

export function isModelGameLesson(lesson: LessonSummary) {
  // Title/subtitle only — chapter copy often says “sample game” and was kicking
  // whole repertoires (Bird, London, Caro…) into the Games lane.
  const titleSub = `${lesson.title} ${lesson.subtitle}`.toLowerCase()
  return /^sample game\b/.test(titleSub)
    || /capablanca|corzo|vienna gambit|havana 1901|\bmodel game\b/.test(titleSub)
}

export function isImportedLesson(lesson: LessonSummary) {
  const text = haystack(lesson)
  const sub = (lesson.subtitle || '').toUpperCase()
  return sub.includes('LICHESS') || sub.includes('IMPORTED') || /source:\s*lichess/i.test(text)
}

export function isReassessLesson(lesson: LessonSummary) {
  const text = haystack(lesson)
  const titleSub = `${lesson.title} ${lesson.subtitle}`.toLowerCase()
  if (/tournament player|dvoretsky|yusupov|analysing your own|analyzing your own|chessplayer'?s strengths|technique of working|zukertort|annotator'?s doubts/.test(titleSub)) return false
  if (/reassess|silman|imbalance|diagram \d+|space —|material —|initiative —|lead in development|king safety —|statics vs|planning —|pawn structure —|superior minor|control of a (key|hole)|talk to the board|two bishops|bishops of opposite|creating an open file/.test(titleSub)) return true
  return /reassess|imbalance|silman/.test(text)
}

export function isTournamentLesson(lesson: LessonSummary) {
  const text = haystack(lesson)
  const titleSub = `${lesson.title} ${lesson.subtitle}`.toLowerCase()
  return /tournament player|dvoretsky|yusupov|analysing your own|analyzing your own|chessplayer'?s strengths|annotator'?s doubts|technique of working|zukertort|superfluous|studying the classics|finding new ideas|assessing a position|feel for the king|kaidanov|shereshevsky/.test(titleSub)
    || /tournament player|dvoretsky|yusupov|kaidanov|shereshevsky/.test(text)
}

/** What kind of study unit this is — books stay distinct from games. */
export function chapterKindForLesson(lesson: LessonSummary): ChapterKind {
  if (isImportedLesson(lesson)) return 'imported-game'
  if (isModelGameLesson(lesson)) return 'model-game'
  return 'book-chapter'
}

export function laneIdForLesson(lesson: LessonSummary): StudyLaneId {
  const kind = chapterKindForLesson(lesson)
  if (kind === 'imported-game') return 'lichess'
  if (kind === 'model-game') return 'games'
  return 'books'
}

export function laneById(id: StudyLaneId) {
  return STUDY_LANES.find((lane) => lane.id === id) ?? STUDY_LANES[0]!
}

/**
 * Authored book id for book-chapters only.
 * Model games and imports return null — they are not shelf book chapters.
 */
export function bookIdForLesson(lesson: LessonSummary): StudyBookId | null {
  if (chapterKindForLesson(lesson) !== 'book-chapter') return null
  if (isTournamentLesson(lesson)) return 'tournament'
  if (isReassessLesson(lesson)) return 'reassess'
  return 'mco'
}

/** Shelf helper: which book chip is active while browsing Books lane. */
export function bookIdForShelf(lesson: LessonSummary): StudyBookId {
  return bookIdForLesson(lesson) ?? 'mco'
}

export function bookById(id: StudyBookId) {
  return STUDY_BOOKS.find((book) => book.id === id) ?? STUDY_BOOKS[0]!
}

/** Stable reading order for Training for the Tournament Player shelf chapters. */
const TOURNAMENT_CHAPTER_ORDER = [
  'strengths and weaknesses',
  'analysing your own games — the method',
  'analysing your own games — karpov',
  'analysing your own games — timman',
  'analysing your own games — exercises',
  "analysing your own games — the annotator",
  'technique of working — methods',
  'technique of working — zukertort',
  'technique of working — the \'superfluous',
  'studying the classics',
  'finding new ideas',
  'assessing a position and choosing a plan',
  'a feel for the king',
  'feel for the king',
]

function tournamentChapterRank(title: string) {
  const lower = title.toLowerCase()
  const index = TOURNAMENT_CHAPTER_ORDER.findIndex((key) => lower.includes(key))
  return index < 0 ? 999 : index
}

export function lessonsForBook(lessons: LessonSummary[], bookId: StudyBookId) {
  const filtered = lessons.filter((lesson) => isStudyChapter(lesson) && bookIdForLesson(lesson) === bookId)
  if (bookId !== 'tournament') return filtered
  return [...filtered].sort((a, b) => tournamentChapterRank(a.title) - tournamentChapterRank(b.title) || a.title.localeCompare(b.title))
}

export function lessonsForLane(lessons: LessonSummary[], laneId: StudyLaneId) {
  if (laneId === 'puzzles') return []
  return lessons.filter((lesson) => isStudyChapter(lesson) && laneIdForLesson(lesson) === laneId)
}

export function lessonsForKind(lessons: LessonSummary[], kind: ChapterKind) {
  return lessons.filter((lesson) => isStudyChapter(lesson) && chapterKindForLesson(lesson) === kind)
}

export function groupLessonsByBook(lessons: LessonSummary[]) {
  return STUDY_BOOKS
    .map((book) => ({ book, lessons: lessonsForBook(lessons, book.id) }))
    .filter((group) => group.lessons.length > 0)
}

/** Opening topics inside the MCO book only — Games live in their own lane. */
export const MCO_TOPIC_IDS: OpeningTopicId[] = [
  'italian', 'ruy', 'scotch', 'petroff', 'sicilian', 'caro', 'french', 'scandinavian',
  'qg', 'semi-slav', 'slav', 'catalan', 'nimzo', 'qid', 'grunfeld', 'kid', 'benoni',
  'english', 'reti', 'london', 'bird',
]

export function mcoTopicsPresent(lessons: LessonSummary[]) {
  const present = new Set(lessonsForBook(lessons, 'mco').map((lesson) => topicIdForLesson(lesson)))
  return MCO_TOPIC_IDS.filter((id) => present.has(id))
}

/** Eyebrow label for Story chrome — keeps books visually apart from games. */
export function studyEyebrowForLesson(lesson: LessonSummary) {
  const kind = chapterKindForLesson(lesson)
  if (kind === 'imported-game') return 'YOUR GAME'
  if (kind === 'model-game') return 'MODEL GAME'
  const bookId = bookIdForLesson(lesson)
  if (bookId === 'reassess') return 'REASSESS'
  if (bookId === 'tournament') return 'TOURNAMENT'
  const topic = topicIdForLesson(lesson)
  if (topic === 'strategy') return 'REASSESS'
  const short = topic === 'qg' ? 'Q. GAMBIT'
    : topic === 'kid' ? 'KID'
      : topic === 'caro' ? 'CARO-KANN'
        : topic === 'qid' ? 'Q. INDIAN'
          : topic === 'semi-slav' ? 'SEMI-SLAV'
            : topic === 'grunfeld' ? 'GRÜNFELD'
              : topic === 'reti' ? 'RÉTI'
                : topic.toUpperCase()
  return `MCO · ${short}`
}
