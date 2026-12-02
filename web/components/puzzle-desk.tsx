'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Bookmark, BookOpen, Check, Lightbulb, RotateCcw, Sparkles, Target } from 'lucide-react'
import {
  allBookPuzzles,
  bookPuzzleById,
  type BookPuzzle,
  type BookPuzzleSource,
} from '@/lib/puzzles/book-puzzles'
import {
  isPuzzleSaved,
  isPuzzleSolved,
  readSavedPuzzleIds,
  readSolvedPuzzleIds,
  togglePuzzleSaved,
} from '@/lib/puzzles/progress-local'
import type { MaterialLink } from '@/lib/puzzles/material-links'

export function PuzzleShelf({
  onStart,
  activeId,
  chapterFilter,
}: {
  onStart: (puzzle: BookPuzzle) => void
  activeId?: string | null
  chapterFilter?: string | null
}) {
  const [source, setSource] = useState<BookPuzzleSource | 'all'>('all')
  const [chapter, setChapter] = useState<string>(chapterFilter || 'all')
  const [solvedIds, setSolvedIds] = useState<string[]>([])
  const [savedIds, setSavedIds] = useState<string[]>([])
  const [savedOnly, setSavedOnly] = useState(false)

  useEffect(() => {
    setSolvedIds(readSolvedPuzzleIds())
    setSavedIds(readSavedPuzzleIds())
  }, [activeId])

  useEffect(() => {
    if (chapterFilter) setChapter(chapterFilter)
  }, [chapterFilter])

  const puzzles = useMemo(() => {
    const all = allBookPuzzles()
    return all.filter((p) => {
      if (source !== 'all' && p.source !== source) return false
      if (chapter !== 'all' && p.chapterTitle !== chapter) return false
      if (savedOnly && !savedIds.includes(p.id)) return false
      return true
    })
  }, [source, chapter, savedOnly, savedIds])
  const chapters = useMemo(() => {
    const map = new Map<string, number>()
    for (const p of allBookPuzzles()) {
      if (source !== 'all' && p.source !== source) continue
      map.set(p.chapterTitle, (map.get(p.chapterTitle) || 0) + 1)
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  }, [source])

  return (
    <div className="puzzle-shelf">
      <div className="study-focus-card opening-hub-card">
        <span className="eyebrow">PUZZLES</span>
        <strong>Test what you studied</strong>
        <small>Progress and bookmarks stay on this device. Each card links back to the chapter that teaches the idea.</small>
        <span className="study-focus-players">
          {solvedIds.length} solved · {savedIds.length} saved · {puzzles.length} shown
        </span>
      </div>

      <div className="topic-chip-row" role="tablist" aria-label="Puzzle source">
        {([
          ['all', 'All'],
          ['reassess', 'Reassess'],
          ['tournament', 'Tournament'],
          ['mco', 'MCO'],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={source === id}
            className={`topic-chip${source === id ? ' active' : ''}`}
            onClick={() => { setSource(id); setChapter('all') }}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          role="tab"
          aria-selected={savedOnly}
          className={`topic-chip${savedOnly ? ' active' : ''}`}
          onClick={() => setSavedOnly((value) => !value)}
        >
          Saved
        </button>
      </div>

      <label className="puzzle-chapter-filter">
        <span className="eyebrow">CHAPTER</span>
        <select value={chapter} onChange={(event) => setChapter(event.target.value)}>
          <option value="all">All chapters</option>
          {chapters.map(([title, count]) => (
            <option key={title} value={title}>{title} ({count})</option>
          ))}
        </select>
      </label>

      <ul className="puzzle-card-list">
        {puzzles.map((puzzle, index) => {
          const solved = solvedIds.includes(puzzle.id) || isPuzzleSolved(puzzle.id)
          const saved = savedIds.includes(puzzle.id) || isPuzzleSaved(puzzle.id)
          return (
            <li key={puzzle.id}>
              <button
                type="button"
                className={`puzzle-card${activeId === puzzle.id ? ' active' : ''}${solved ? ' solved' : ''}`}
                onClick={() => onStart(puzzle)}
              >
                <span className="puzzle-card-meta">
                  <span className="puzzle-source-tag">{puzzle.source === 'mco' ? 'MCO' : puzzle.source === 'tournament' ? 'TOURNAMENT' : 'REASSESS'}</span>
                  <span>{puzzle.theme}</span>
                  {solved ? <span className="puzzle-solved-pill"><Check size={12} /> Solved</span> : null}
                  {saved ? <span className="puzzle-saved-pill"><Bookmark size={12} /> Saved</span> : null}
                </span>
                <strong>{puzzle.prompt}</strong>
                <small>{puzzle.chapterTitle}</small>
                <span className="puzzle-card-cta">{activeId === puzzle.id ? 'Solving…' : `Start · #${index + 1}`}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function PuzzleSolvePanel({
  puzzle,
  solved,
  feedback,
  hintLevel,
  missCount = 0,
  chapterProgress,
  materialLinks = [],
  saved,
  onToggleSave,
  onHint,
  onReset,
  onReplayBoard,
  onNext,
  onExit,
}: {
  puzzle: BookPuzzle
  solved: boolean
  feedback: string
  hintLevel: number
  missCount?: number
  chapterProgress?: string
  materialLinks?: MaterialLink[]
  saved?: boolean
  onToggleSave?: () => void
  onHint: () => void
  onReset: () => void
  onReplayBoard?: () => void
  onNext: () => void
  onExit: () => void
}) {
  const visibleHints = puzzle.hints.slice(0, Math.min(hintLevel, puzzle.hints.length))
  const primary = materialLinks[0]

  return (
    <section className={`puzzle-solve-panel${solved ? ' solved' : ''}${missCount >= 3 && !solved ? ' warned' : ''}`} aria-label="Puzzle desk">
      <div className="puzzle-solve-head">
        <span className="eyebrow">{puzzle.source === 'mco' ? 'MCO PUZZLE' : puzzle.source === 'tournament' ? 'TOURNAMENT PUZZLE' : 'REASSESS PUZZLE'}</span>
        <button type="button" className="middlegame-refresh" onClick={onExit}>Back to chapter</button>
      </div>
      {chapterProgress ? (
        <p className="puzzle-chapter-progress" aria-live="polite">
          Chapter quizzes <strong>{chapterProgress}</strong>
          {missCount > 0 && !solved ? <span className="puzzle-miss-pill">Misses {missCount}</span> : null}
        </p>
      ) : null}
      <div className="puzzle-prompt-card">
        <span className="training-mark"><Target size={18} /></span>
        <div>
          <strong>{puzzle.prompt}</strong>
          <small>{puzzle.sideToMove === 'w' ? 'White' : 'Black'} to move · {puzzle.theme}</small>
        </div>
      </div>
      <p className="puzzle-chapter-link">
        From{' '}
        {primary ? (
          <Link href={`/study/${primary.id}`} className="training-source-link">{puzzle.chapterTitle}</Link>
        ) : (
          <em>{puzzle.chapterTitle}</em>
        )}
      </p>

      {materialLinks.length ? (
        <div className="training-material-links puzzle-material-links">
          <span className="eyebrow">HOW IT WAS TAUGHT</span>
          <ul>
            {materialLinks.map((item) => (
              <li key={item.id}>
                <Link href={`/study/${item.id}`} className="training-source-link">
                  {item.title}
                  {item.subtitle ? <small>{item.subtitle}</small> : null}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className={`training-result${solved ? ' success' : feedback ? ' retry' : ''}`} role="status">
        {solved ? (
          <><Check size={16} /> {feedback || 'Solved — progress saved. Streak reward unlocked.'}</>
        ) : feedback ? (
          <><RotateCcw size={16} /> {feedback}</>
        ) : (
          'Play the best move on the board — nail it for a streak reward.'
        )}
      </div>
      {!solved && feedback ? (
        <div className={`quiz-try-again-tip${missCount >= 3 ? ' warned' : ''}`} role="status">
          <span className="eyebrow">{missCount >= 3 ? 'WARNING · FREE TIP' : 'FREE OPENING TIP'}</span>
          <p>{puzzle.planWhy || puzzle.hints[0]}</p>
          <small>
            {missCount >= 3
              ? 'Replay the board section or reset and try again — the tip stays unlocked.'
              : 'Reset the board and try again — the tip stays unlocked.'}
          </small>
        </div>
      ) : null}

      {visibleHints.length ? (
        <ol className="puzzle-hint-list">
          {visibleHints.map((hint, index) => (
            <li key={`${puzzle.id}-hint-${index}`}>
              <span className="eyebrow">HINT {index + 1}</span>
              <p>{hint}</p>
            </li>
          ))}
        </ol>
      ) : null}

      <div className="puzzle-solve-actions">
        <button type="button" className="study-board-btn" onClick={onHint} disabled={solved || hintLevel >= puzzle.hints.length}>
          <Lightbulb size={16} />
          <span>{hintLevel >= puzzle.hints.length ? 'No more hints' : hintLevel === 0 ? 'Hint from chapter' : 'Deeper hint'}</span>
        </button>
        <button type="button" className="study-board-btn" onClick={onReset}>
          <RotateCcw size={16} /><span>Reset</span>
        </button>
        {onToggleSave ? (
          <button type="button" className={`study-board-btn${saved ? ' tool-active' : ''}`} onClick={onToggleSave}>
            <Bookmark size={16} /><span>{saved ? 'Saved' : 'Save'}</span>
          </button>
        ) : null}
        {onReplayBoard && missCount >= 2 && !solved ? (
          <button type="button" className="study-board-btn" onClick={onReplayBoard}>
            <BookOpen size={16} /><span>Replay board</span>
          </button>
        ) : null}
        {solved ? (
          <button type="button" className="study-reader-continue" onClick={onNext}>
            <Sparkles size={16} /><span>Next chapter quiz</span>
          </button>
        ) : null}
      </div>
    </section>
  )
}

export function nextBookPuzzle(currentId: string, chapterTitle?: string | null) {
  const all = allBookPuzzles()
  const scoped = chapterTitle
    ? all.filter((p) => {
      const hay = p.chapterTitle.toLowerCase()
      const needle = chapterTitle.toLowerCase().trim()
      return hay === needle || hay.includes(needle) || needle.includes(hay)
    })
    : all
  const list = scoped.length ? scoped : all
  const index = list.findIndex((p) => p.id === currentId)
  if (index < 0) return list[0] ?? null
  if (index >= list.length - 1) return null
  return list[index + 1] ?? null
}

export { bookPuzzleById, togglePuzzleSaved }
