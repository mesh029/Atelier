'use client'

import { useState, type FormEvent } from 'react'
import { BookOpen, Check, ChevronDown, Compass, Lightbulb, RotateCcw, Sparkles, Target, WandSparkles } from 'lucide-react'
import type { Move } from 'chess.js'
import type { AnnotationColor, AnnotationSymbol, BoardSquare, SquareAnnotation } from '@/components/chess-board'
import type { ChessProgress } from '@/lib/progress'

export type StudioMode = 'learn' | 'book' | 'explorer' | 'training' | 'analysis' | 'annotations'
export type Chapter = { id: 'italian' | 'principles' | 'tactics'; title: string; subtitle: string; copy: string; takeaway: string }
export type PlayedMove = { from: BoardSquare; to: BoardSquare; san: string; color: 'w' | 'b' }
export type CommentNote = { square: BoardSquare | null; text: string; ply: number }

export const chapters: Chapter[] = [
  { id: 'italian', title: 'The Italian Game', subtitle: 'OPENING · CHAPTER 01', copy: 'The Italian Game begins with 1. e4 e5 2. Nf3 Nc6 3. Bc4. White develops quickly, aims at the sensitive f7-square, and keeps the center open for active pieces.', takeaway: 'Develop with tempo, then castle before starting an attack.' },
  { id: 'principles', title: 'Opening principles', subtitle: 'FOUNDATIONS · CHAPTER 02', copy: 'Good openings make the next move easier. Occupy the center with pawns, bring knights and bishops into play, and avoid moving the same piece twice without a reason.', takeaway: 'Let each move develop a piece or improve the center.' },
  { id: 'tactics', title: 'Spot the fork', subtitle: 'TACTICS · CHAPTER 03', copy: 'A fork attacks two targets at once. Knights are especially good at forks because their jump cannot be blocked. Before every move, look for checks, captures, and threats.', takeaway: 'Name both targets before you play the fork.' },
]

const annotationHues: { id: AnnotationColor; label: string }[] = [
  { id: 'gold', label: 'Gold — candidate move' },
  { id: 'blue', label: 'Blue — positional idea' },
  { id: 'coral', label: 'Coral — caution' },
]
const symbols: { id: AnnotationSymbol; label: string }[] = [
  { id: 'circle', label: 'Circle' },
  { id: 'good', label: 'Good move' },
  { id: 'question', label: 'Question' },
  { id: 'x', label: 'Remove' },
]

export function ProgressRail({
  progress,
  selectedChapter,
  onSelectChapter,
  onCompleteLesson,
  signedIn,
  lessonCompleted,
}: {
  progress: ChessProgress
  selectedChapter: Chapter
  onSelectChapter: (chapter: Chapter) => void
  onCompleteLesson: () => void
  signedIn: boolean
  lessonCompleted: boolean
}) {
  const completed = Math.min(progress.completedLessons, chapters.length)
  return (
    <aside className="lesson-rail" aria-label="Learning path and progress">
      <div className="eyebrow">YOUR LEARNING PATH</div>
      <h1>Play with<br />purpose.</h1>
      <p className="rail-intro">Small lessons. Better instincts. One move at a time.</p>
      <label className="course-select-label" htmlFor="course-select">CURRENT CHAPTER</label>
      <div className="course-select-wrap">
        <BookOpen className="course-icon" aria-hidden="true" />
        <select id="course-select" className="course-select" value={selectedChapter.id} onChange={(event) => {
          const chapter = chapters.find((item) => item.id === event.target.value)
          if (chapter) onSelectChapter(chapter)
        }}>
          {chapters.map((chapter) => <option key={chapter.id} value={chapter.id}>{chapter.title}</option>)}
        </select>
        <ChevronDown className="course-chevron" aria-hidden="true" />
      </div>
      <div className="progress-label"><span>LESSONS COMPLETED</span><span>{completed} / {chapters.length}</span></div>
      <div className="progress-track" role="progressbar" aria-label="Lessons completed" aria-valuemin={0} aria-valuemax={chapters.length} aria-valuenow={completed}><span style={{ width: `${(completed / chapters.length) * 100}%` }} /></div>
      <div className="progress-stat-grid">
        <div><strong>{progress.accuracy}%</strong><span>accuracy</span></div>
        <div><strong>{progress.solvedExercises}</strong><span>exercises</span></div>
        <div><strong>{progress.completedChapters.length}</strong><span>chapters</span></div>
      </div>
      <div className="lesson-steps" aria-label="Chapter list">
        {chapters.map((chapter, index) => {
          const done = progress.completedChapters.includes(chapter.id)
          const current = selectedChapter.id === chapter.id
          return (
            <button key={chapter.id} type="button" className={`step ${done ? 'complete' : current ? 'current' : 'upcoming'}`} onClick={() => onSelectChapter(chapter)} aria-current={current ? 'step' : undefined}>
              <span className="step-marker">{done ? <Check size={11} /> : index + 1}</span>
              <span><strong>{chapter.title}</strong><small>{done ? 'Chapter completed' : chapter.subtitle.toLowerCase()}</small></span>
            </button>
          )
        })}
      </div>
      <button type="button" className="complete-lesson-button" onClick={onCompleteLesson} disabled={lessonCompleted} aria-pressed={lessonCompleted}>
        <Check size={15} /> {lessonCompleted ? 'Lesson completed' : 'Mark lesson complete'}
      </button>
      {!signedIn && <p className="progress-signin-note">Sign in to keep progress synced across devices.</p>}
      <div className="streak-card"><span className="streak-spark"><Target size={17} /></span><span><strong>Practice adds up</strong><small>{progress.attempts} recorded training attempts</small></span></div>
    </aside>
  )
}

export function ModePanel({
  mode,
  chapter,
  onSelectChapter,
  candidates,
  onExploreMove,
  trainingSolved,
  trainingFeedback,
  onResetTraining,
  analysisScore,
  analysisText,
  annotationColor,
  onAnnotationColor,
  annotationSymbol,
  onAnnotationSymbol,
  commentSquare,
  comments,
  onCommentSquare,
  onAddComment,
  studyTitle,
  onLoadSample,
  onImportPgn,
}: {
  mode: StudioMode
  chapter: Chapter
  onSelectChapter: (chapter: Chapter) => void
  candidates: Move[]
  onExploreMove: (move: Move) => void
  trainingSolved: boolean
  trainingFeedback: string
  onResetTraining: () => void
  analysisScore: number
  analysisText: string
  annotationColor: AnnotationColor
  onAnnotationColor: (color: AnnotationColor) => void
  annotationSymbol: AnnotationSymbol
  onAnnotationSymbol: (symbol: AnnotationSymbol) => void
  commentSquare: BoardSquare | null
  comments: CommentNote[]
  onCommentSquare: (square: BoardSquare) => void
  onAddComment: (text: string) => void
  studyTitle: string
  onLoadSample: () => void
  onImportPgn: (pgn: string) => string | null
}) {
  const [commentDraft, setCommentDraft] = useState('')
  const [pgnDraft, setPgnDraft] = useState('')
  const [pgnNotice, setPgnNotice] = useState('')
  const [hintVisible, setHintVisible] = useState(false)
  const [chapterIndex, setChapterIndex] = useState(0)

  const panelTitle = {
    learn: 'A moment to think',
    book: 'Read beside the board',
    explorer: 'Try another line',
    training: 'Position challenge',
    analysis: 'Position analysis',
    annotations: 'Your study notes',
  }[mode]
  const panelIcon = mode === 'book' ? <BookOpen /> : mode === 'explorer' ? <Compass /> : mode === 'training' ? <Target /> : mode === 'analysis' ? <Sparkles /> : mode === 'annotations' ? <WandSparkles /> : <Lightbulb />

  function submitComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!commentDraft.trim()) return
    onAddComment(commentDraft.trim())
    setCommentDraft('')
  }

  function submitPgn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!pgnDraft.trim()) return
    const error = onImportPgn(pgnDraft.trim())
    setPgnNotice(error || 'Annotated PGN loaded. Use the move controls to read along.')
    if (!error) setPgnDraft('')
  }

  return (
    <aside className="coach-panel" aria-label={`${panelTitle} panel`}>
      <div className="coach-header">
        <span className="coach-icon">{panelIcon}</span>
        <span><small>{mode === 'book' ? 'BOOK MODE' : mode === 'explorer' ? 'MOVE EXPLORER' : mode === 'training' ? 'TRAINING MODE' : mode === 'analysis' ? 'ANALYSIS' : mode === 'annotations' ? 'ANNOTATIONS' : 'YOUR COACH'}</small><strong>{panelTitle}</strong></span>
        <span className="coach-online" aria-hidden="true" />
      </div>

      {mode === 'learn' && <>
        <div className="coach-message"><p>Before you castle, make sure the path is clear. Your king and rook both need room to move.</p><p>Try developing your <strong>knight</strong> first.</p></div>
        <div className="coach-tip"><span className="tip-icon">✳</span><span><strong>Why this matters</strong><small>Castling protects your king and activates your rook in one move.</small></span></div>
        <button type="button" className={`hint-button${hintVisible ? ' hint-active' : ''}`} onClick={() => setHintVisible((visible) => !visible)}><Lightbulb />{hintVisible ? 'Hint: develop first' : 'Show me a hint'}<span>↗</span></button>
        {hintVisible && <p className="hint-detail">Look at the knight on g1. A developing move opens the way to castle.</p>}
      </>}

      {mode === 'book' && <div className="book-reader">
        {!studyTitle && <div className="book-chapter-switcher">{chapters.map((item, index) => <button key={item.id} type="button" className={chapter.id === item.id ? 'active' : ''} aria-label={`Read ${item.title}`} aria-pressed={chapter.id === item.id} onClick={() => { onSelectChapter(item); setChapterIndex(index) }}><span>{String(index + 1).padStart(2, '0')}</span></button>)}</div>}
        <div className="eyebrow">{studyTitle ? 'ANNOTATED GAME' : chapter.subtitle}</div>
        <h3>{studyTitle || chapter.title}</h3>
        <p>{studyTitle ? 'Follow the main line with its original position comments, colored squares, and candidate arrows.' : chapter.copy}</p>
        {comments.length > 0 && <div className="book-commentary" aria-live="polite"><span className="eyebrow">AT THIS POSITION</span>{comments.map((comment, index) => <p key={`${comment.ply}-${index}`}>{comment.text}</p>)}</div>}
        {!studyTitle && <blockquote><span>KEY IDEA</span>{chapter.takeaway}</blockquote>}
        <button type="button" className="book-sample-button" onClick={() => { onLoadSample(); setPgnNotice('Capablanca sample loaded. Step through the moves to follow its annotations.') }}>Load annotated sample game</button>
        <details className="book-pgn-import"><summary>Import annotated PGN</summary><form onSubmit={submitPgn}><label htmlFor="study-pgn">Paste a PGN game</label><textarea id="study-pgn" value={pgnDraft} onChange={(event) => setPgnDraft(event.target.value)} placeholder="Paste PGN with comments, [%cal] arrows, or [%csl] square highlights…" maxLength={50000} rows={5} /><button type="submit" disabled={!pgnDraft.trim()}>Load into book mode</button>{pgnNotice && <p role="status">{pgnNotice}</p>}</form><small>Loads the main line, comments, colored arrows, and square highlights.</small></details>
        {!studyTitle && <div className="book-reader-footer"><span>CHAPTER {chapterIndex + 1} OF {chapters.length}</span><button type="button" onClick={() => { const next = (chapters.findIndex((item) => item.id === chapter.id) + 1) % chapters.length; onSelectChapter(chapters[next]); setChapterIndex(next) }}>Next chapter <span aria-hidden="true">→</span></button></div>}
      </div>}

      {mode === 'explorer' && <div className="mode-content"><p className="mode-intro">Choose a legal move to branch from this position. Your current line stays available in move history.</p><div className="candidate-list">{candidates.length ? candidates.slice(0, 5).map((move, index) => <button key={`${move.from}-${move.to}-${index}`} type="button" onClick={() => onExploreMove(move)}><span className="candidate-rank">{String(index + 1).padStart(2, '0')}</span><strong>{move.san}</strong><span className="candidate-path">{move.from} → {move.to}</span></button>) : <p className="empty-state">No legal moves in this position.</p>}</div><p className="panel-footnote">Each choice creates a fresh variation from the current move.</p></div>}

      {mode === 'training' && <div className="mode-content"><div className="training-prompt"><span className="training-mark"><Target size={18} /></span><span><strong>Develop into the center</strong><small>Find White&apos;s strongest first move.</small></span></div><div className={`training-result${trainingSolved ? ' success' : trainingFeedback ? ' retry' : ''}`} role="status">{trainingSolved ? 'Solved. e4 claims central space and opens lines for your pieces.' : trainingFeedback || 'White to move · Starting position'}</div><button type="button" className="hint-button" onClick={onResetTraining}><RotateCcw />Reset exercise<span>↻</span></button><p className="panel-footnote">The green target highlight is revealed after a correct solution.</p></div>}

      {mode === 'analysis' && <div className="mode-content"><div className="eval-card"><div className="eval-number">{analysisScore > 0 ? '+' : ''}{analysisScore.toFixed(1)}</div><div><strong>Material balance</strong><small>White perspective · approximate</small></div><div className="eval-bar" aria-label={`White material evaluation ${analysisScore}`}><span style={{ width: `${Math.max(15, Math.min(85, 50 + analysisScore * 11))}%` }} /></div></div><div className="analysis-note"><span className="note-dot" /><p>{analysisText}</p></div><p className="panel-footnote">A lightweight material and development read—not a chess-engine search.</p></div>}

      {mode === 'annotations' && <div className="mode-content annotation-tools-panel">
        <p className="mode-intro">Choose a hue and tool, then select squares on the board. Comments attach to the highlighted square.</p>
        <div className="annotation-setting"><span>ARROW / HIGHLIGHT COLOR</span><div className="annotation-colors">{annotationHues.map((hue) => <button key={hue.id} type="button" className={`annotation-color color-${hue.id}${annotationColor === hue.id ? ' active' : ''}`} aria-label={hue.label} aria-pressed={annotationColor === hue.id} onClick={() => onAnnotationColor(hue.id)} />)}</div></div>
        <div className="annotation-setting"><span>SYMBOL</span><div className="symbol-options">{symbols.map((symbol) => <button key={symbol.id} type="button" className={annotationSymbol === symbol.id ? 'active' : ''} aria-label={symbol.label} aria-pressed={annotationSymbol === symbol.id} onClick={() => onAnnotationSymbol(symbol.id)}>{symbol.id === 'good' ? '!' : symbol.id === 'question' ? '?' : symbol.id === 'x' ? '×' : '○'}</button>)}</div></div>
        <div className="comment-target">{commentSquare ? `Comment on ${commentSquare}` : 'Select a square to attach a comment'}</div>
        <form className="comment-form" onSubmit={submitComment}><label className="sr-only" htmlFor="board-comment">Add a study comment</label><textarea id="board-comment" value={commentDraft} onChange={(event) => setCommentDraft(event.target.value)} placeholder="Write a thought about this position…" rows={2} /><button type="submit" disabled={!commentSquare || !commentDraft.trim()}>Add comment</button></form>
        <div className="comment-list" aria-live="polite">{comments.map((comment, index) => <div className="comment-item" key={`${comment.square ?? 'position'}-${comment.ply}-${index}`}><strong>{comment.square ?? 'POSITION'}</strong><p>{comment.text}</p>{comment.square && <button type="button" onClick={() => onCommentSquare(comment.square as BoardSquare)}>View square</button>}</div>)}</div>
      </div>}

    </aside>
  )
}
