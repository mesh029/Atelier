/**
 * Offline audit: book → board → puzzle pathway health (no DB required).
 * Run: node --import tsx scripts/audit-study-pathway.ts
 */
import { getReassessExamples } from '../lib/books/reassess-examples'
import { TOURNAMENT_EXAMPLES } from '../lib/books/tournament-examples'
import { CURATED_MCO, CURATED_TOURNAMENT } from '../lib/books/curated-essentials'
import { bookPuzzlesForChapter, bookPuzzleChapters } from '../lib/puzzles/book-puzzles'
import { SLIDE_CATALOG } from '../lib/study/slide-catalog'
import { resolveSlideCurriculum } from '../lib/study/slide-curriculum'
import type { LessonSummary } from '@atelier/chess'

type Row = {
  book: string
  title: string
  plies: number
  copyLen: number
  puzzles: number
  mg: number
  hasPuzzleSlide: boolean
  requireSolves: number | null
  flags: string[]
}

function lessonStub(title: string, subtitle: string, copy: string, takeaway: string): LessonSummary {
  return {
    id: `audit:${title}`,
    title,
    subtitle,
    copy,
    takeaway,
    fen: 'start',
    opening: title,
    topic: 'strategy',
    origin: 'authored',
  } as LessonSummary
}

function scoreExample(book: string, ex: {
  title: string
  subtitle: string
  copy: string
  takeaway: string
  steps: { san: string }[]
  matchTitles?: string[]
}): Row {
  const puzzles = bookPuzzlesForChapter(ex.title)
  const mg = puzzles.filter((p) => Number(p.fen.split(' ')[5] || 1) >= 8).length
  const stub = lessonStub(ex.title, ex.subtitle, ex.copy, ex.takeaway)
  const deck = resolveSlideCurriculum(stub, SLIDE_CATALOG)!
  const puzzleSlide = deck.slides.find((s) => s.kind === 'puzzle')
  const flags: string[] = []
  if (ex.steps.length < 12 && !/King Safety|Punish the Central|Dark-Square|Weak Pawns/i.test(ex.title)) flags.push('THIN_LINE')
  // Long annotated games can carry a shorter framing copy; diagrams/openings need fuller prose.
  const minCopy = ex.steps.length >= 40 ? 250 : 400
  if (ex.copy.trim().length < minCopy) flags.push('SHORT_COPY')
  if (puzzles.length < (book === 'mco' ? 10 : 7)) flags.push(`FEW_PUZZLES:${puzzles.length}`)
  if (book === 'mco' && mg < 5) flags.push(`WEAK_MG:${mg}`)
  if (!puzzleSlide) flags.push('NO_PUZZLE_SLIDE')
  if (puzzleSlide && !puzzleSlide.requirePuzzleSolves && !puzzleSlide.requirePuzzleVisit) flags.push('SOFT_PUZZLE_GATE')
  return {
    book,
    title: ex.title,
    plies: ex.steps.length,
    copyLen: ex.copy.trim().length,
    puzzles: puzzles.length,
    mg,
    hasPuzzleSlide: Boolean(puzzleSlide),
    requireSolves: puzzleSlide?.requirePuzzleSolves ?? null,
    flags,
  }
}

function main() {
  const rows: Row[] = [
    ...getReassessExamples().map((ex) => scoreExample('reassess', ex)),
    ...TOURNAMENT_EXAMPLES.map((ex) => scoreExample('tournament', ex)),
    ...CURATED_TOURNAMENT.map((ex) => scoreExample('tournament', ex)),
    ...CURATED_MCO.map((ex) => scoreExample('mco', ex)),
  ]

  const fails = rows.filter((r) => r.flags.length)
  console.log('Study pathway audit')
  console.log(`chapters ${rows.length} · flagged ${fails.length}`)
  console.log('---')
  for (const r of fails) {
    console.log(`${r.book.padEnd(10)} ${String(r.plies).padStart(2)}ply copy=${String(r.copyLen).padStart(4)} pz=${r.puzzles} mg=${r.mg} slide=${r.hasPuzzleSlide ? 'Y' : 'N'} | ${r.flags.join(', ')} | ${r.title.slice(0, 48)}`)
  }
  console.log('---')
  for (const source of ['mco', 'reassess', 'tournament'] as const) {
    const chapters = bookPuzzleChapters(source)
    const under = chapters.filter((c) => c.count < (source === 'mco' ? 10 : 7))
    console.log(`${source} puzzle chapters ${chapters.length} under-target ${under.length}`)
  }
  if (fails.length) process.exitCode = 1
}

main()
