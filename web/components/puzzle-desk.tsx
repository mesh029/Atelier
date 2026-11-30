'use client'

import { useMemo, useState } from 'react'
import { Check, Lightbulb, RotateCcw, Sparkles, Target } from 'lucide-react'
import {
  allBookPuzzles,
  bookPuzzleById,
  type BookPuzzle,
  type BookPuzzleSource,
} from '@/lib/puzzles/book-puzzles'

export function PuzzleShelf({
  onStart,
  activeId,
}: {
  onStart: (puzzle: BookPuzzle) => void
  activeId?: string | null
}) {
  const [source, setSource] = useState<BookPuzzleSource | 'all'>('all')
  const [chapter, setChapter] = useState<string>('all')
  const puzzles = useMemo(() => {
    const all = allBookPuzzles()
    return all.filter((p) => (source === 'all' || p.source === source) && (chapter === 'all' || p.chapterTitle === chapter))
  }, [source, chapter])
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
        <small>Three quizzes per Reassess chapter, plus MCO opening checks — hints come from the chapter itself.</small>
        <span className="study-focus-players">{puzzles.length} puzzle{puzzles.length === 1 ? '' : 's'}</span>
      </div>

      <div className="topic-chip-row" role="tablist" aria-label="Puzzle source">
        {([
          ['all', 'All'],
          ['reassess', 'Reassess'],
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
        {puzzles.map((puzzle, index) => (
          <li key={puzzle.id}>
            <button
              type="button"
              className={`puzzle-card${activeId === puzzle.id ? ' active' : ''}`}
              onClick={() => onStart(puzzle)}
            >
              <span className="puzzle-card-meta">
                <span className="puzzle-source-tag">{puzzle.source === 'mco' ? 'MCO' : 'REASSESS'}</span>
                <span>{puzzle.theme}</span>
              </span>
              <strong>{puzzle.prompt}</strong>
              <small>{puzzle.chapterTitle}</small>
              <span className="puzzle-card-cta">{activeId === puzzle.id ? 'Solving…' : `Start · #${index + 1}`}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function PuzzleSolvePanel({
  puzzle,
  solved,
  feedback,
  hintLevel,
  onHint,
  onReset,
  onNext,
  onExit,
}: {
  puzzle: BookPuzzle
  solved: boolean
  feedback: string
  hintLevel: number
  onHint: () => void
  onReset: () => void
  onNext: () => void
  onExit: () => void
}) {
  const visibleHints = puzzle.hints.slice(0, Math.min(hintLevel, puzzle.hints.length))

  return (
    <section className={`puzzle-solve-panel${solved ? ' solved' : ''}`} aria-label="Puzzle desk">
      <div className="puzzle-solve-head">
        <span className="eyebrow">{puzzle.source === 'mco' ? 'MCO PUZZLE' : 'REASSESS PUZZLE'}</span>
        <button type="button" className="middlegame-refresh" onClick={onExit}>Library</button>
      </div>
      <div className="puzzle-prompt-card">
        <span className="training-mark"><Target size={18} /></span>
        <div>
          <strong>{puzzle.prompt}</strong>
          <small>{puzzle.sideToMove === 'w' ? 'White' : 'Black'} to move · {puzzle.theme}</small>
        </div>
      </div>
      <p className="puzzle-chapter-link">From <em>{puzzle.chapterTitle}</em></p>

      <div className={`training-result${solved ? ' success' : feedback ? ' retry' : ''}`} role="status">
        {solved ? (
          <><Check size={16} /> {feedback || 'Solved — that matches the chapter idea.'}</>
        ) : (
          feedback || 'Play the best move on the board.'
        )}
      </div>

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
        {solved ? (
          <button type="button" className="study-reader-continue" onClick={onNext}>
            <Sparkles size={16} /><span>Next puzzle</span>
          </button>
        ) : null}
      </div>
    </section>
  )
}

export function nextBookPuzzle(currentId: string) {
  const all = allBookPuzzles()
  const index = all.findIndex((p) => p.id === currentId)
  if (index < 0) return all[0] ?? null
  return all[(index + 1) % all.length] ?? null
}

export { bookPuzzleById }
