'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { BookOpen, Check, ChevronDown, Compass, Lightbulb, RotateCcw, Sparkles, Target, WandSparkles } from 'lucide-react'
import type { Move } from 'chess.js'
import type { AnnotationColor, AnnotationSymbol, LessonSummary, PuzzleSpec, Square, StudyNode } from '@atelier/chess'
import type { ChessProgress } from '@/lib/progress'
import type { MiddlegamePlan } from '@/lib/research/plan-types'
import { planKey } from '@/lib/research/plan-types'
import { evalWhiteShare, formatEval } from '@/lib/research/eval-format'
import { chapterLabel, isPrimaryChapter, mcoChaptersForTopic, topicById, topicIdForLesson, type OpeningTopicId } from '@/lib/openings/topics'
import {
  STUDY_BOOKS,
  STUDY_LANES,
  bookById,
  bookIdForShelf,
  chapterKindForLesson,
  laneById,
  laneIdForLesson,
  lessonsForBook,
  lessonsForLane,
  mcoTopicsPresent,
  studyEyebrowForLesson,
  type StudyBookId,
  type StudyLaneId,
} from '@/lib/openings/books'
import { PuzzleShelf } from '@/components/puzzle-desk'
import type { BookPuzzle } from '@/lib/puzzles/book-puzzles'
import { allBookPuzzles } from '@/lib/puzzles/book-puzzles'

export type StudioMode = 'learn' | 'book' | 'explorer' | 'training' | 'analysis' | 'annotations'
export type CommentNote = { square: Square | null; text: string }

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
  lessons,
  selectedId,
  onSelectLesson,
  onCompleteLesson,
  lessonCompleted,
  open = false,
  browsing = false,
  onBrowseChange,
  onClose,
  lichessUsername,
  onSyncLichess,
  lichessSyncing,
  lichessMessage,
  lesson,
  onStartBookPuzzle,
  activePuzzleId,
}: {
  progress: ChessProgress
  lessons: LessonSummary[]
  selectedId: string
  onSelectLesson: (id: string) => void
  onCompleteLesson: () => void
  signedIn?: boolean
  lessonCompleted: boolean
  open?: boolean
  browsing?: boolean
  onBrowseChange?: (browse: boolean) => void
  onClose?: () => void
  studyMeta?: { event?: string; opening?: string; white?: string; black?: string } | null
  lichessUsername?: string | null
  onSyncLichess?: () => void
  lichessSyncing?: boolean
  lichessMessage?: string | null
  lesson?: LessonSummary
  onStartBookPuzzle?: (puzzle: BookPuzzle) => void
  activePuzzleId?: string | null
}) {
  const current = lessons.find((item) => item.id === selectedId) ?? lessons[0]
  const activeLaneId: StudyLaneId = current ? laneIdForLesson(current) : 'books'
  const activeBookId: StudyBookId = current ? bookIdForShelf(current) : 'mco'
  const activeTopicId = current ? topicIdForLesson(current) : 'bird'
  const activeKind = current ? chapterKindForLesson(current) : 'book-chapter'
  const bookLessons = lessonsForBook(lessons, activeBookId)
  const laneLessons = lessonsForLane(lessons, activeLaneId)
  const topicChapters = activeLaneId === 'books' && activeBookId === 'mco'
    ? mcoChaptersForTopic(lessons, activeTopicId)
    : activeLaneId === 'books'
      ? bookLessons
      : laneLessons
  const mcoTopics = mcoTopicsPresent(lessons)
  const studied = progress.completedLessonIds.length
  const [browseLane, setBrowseLane] = useState<StudyLaneId>(activeLaneId)
  const [browseBook, setBrowseBook] = useState<StudyBookId>(activeBookId)
  const [browseTopic, setBrowseTopic] = useState<OpeningTopicId>(
    activeTopicId === 'games' || activeTopicId === 'strategy' ? 'bird' : activeTopicId,
  )
  const studying = Boolean(current) && !browsing

  useEffect(() => {
    if (!current) return
    setBrowseLane(laneIdForLesson(current))
    setBrowseBook(bookIdForShelf(current))
    const topic = topicIdForLesson(current)
    if (topic !== 'games' && topic !== 'strategy') setBrowseTopic(topic)
  }, [current, browsing])

  const shelfLane = browsing ? browseLane : activeLaneId
  const shelfBook = browsing ? browseBook : activeBookId
  const shelfTopic = browsing ? browseTopic : (activeTopicId === 'games' || activeTopicId === 'strategy' ? browseTopic : activeTopicId)
  const shelfChapters = shelfLane === 'books'
    ? (shelfBook === 'mco' ? mcoChaptersForTopic(lessons, shelfTopic) : lessonsForBook(lessons, shelfBook))
    : lessonsForLane(lessons, shelfLane)
  const chapterItems = studying
    ? (activeLaneId === 'books' && activeBookId === 'mco' ? topicChapters : activeLaneId === 'books' ? bookLessons : laneLessons)
    : shelfChapters

  function openLane(laneId: StudyLaneId) {
    setBrowseLane(laneId)
    if (laneId === 'books') setBrowseBook((current) => current)
  }

  function openBook(bookId: StudyBookId) {
    setBrowseLane('books')
    setBrowseBook(bookId)
  }

  function openTopic(topicId: OpeningTopicId) {
    setBrowseLane('books')
    setBrowseBook('mco')
    setBrowseTopic(topicId)
    const chapters = mcoChaptersForTopic(lessons, topicId)
    const target = chapters.find((item) => isPrimaryChapter(item, topicId)) ?? chapters[0]
    // Always open the opening — chip clicks used to only filter the list, so the board
    // stayed on whatever chapter you were already studying (e.g. Ruy while clicking Bird).
    if (target) onSelectLesson(target.id)
  }

  const storyEyebrow = current ? studyEyebrowForLesson(current) : 'STUDY'
  const chapterStripLabel = (item: LessonSummary) => {
    if (activeLaneId === 'books' && activeBookId === 'mco') return chapterLabel(item, topicIdForLesson(item))
    if (activeLaneId === 'books' && activeBookId === 'reassess') return chapterLabel(item, 'strategy')
    return item.title.slice(0, 22)
  }

  return (
    <aside className={`lesson-rail study-rail${open ? ' rail-open' : ''}${studying ? ' rail-studying' : ' rail-browsing'}`} aria-label="Study shelf">
      {studying ? (
        <>
          <div className="rail-study-head">
            <div>
              <div className="eyebrow">{storyEyebrow}</div>
              <strong className="rail-study-title">{lesson?.title || current?.title}</strong>
              <small>Read under the board · Library to switch chapters</small>
            </div>
            <div className="rail-head-actions">
              <button type="button" className="heading-repertoire-btn" onClick={() => onBrowseChange?.(true)}>Library</button>
              {onClose ? (
                <button type="button" className="library-close-btn" onClick={onClose} aria-label="Close shelf">Close</button>
              ) : null}
            </div>
          </div>

          <div className="rail-mini-track" aria-label="Nearby chapters">
            {chapterItems.map((item, index) => {
              if (item.id !== selectedId) return null
              const prev = chapterItems[index - 1]
              const next = chapterItems[index + 1]
              return (
                <div key={item.id} className="rail-mini-track-row">
                  <button type="button" disabled={!prev} onClick={() => prev && onSelectLesson(prev.id)} aria-label="Previous chapter">←</button>
                  <span>{chapterStripLabel(item)}</span>
                  <button type="button" disabled={!next} onClick={() => next && onSelectLesson(next.id)} aria-label="Next chapter">→</button>
                </div>
              )
            })}
          </div>

          <button type="button" className={`study-complete${lessonCompleted ? ' done' : ''}`} onClick={onCompleteLesson}>
            {lessonCompleted ? 'Marked as studied' : 'Mark chapter studied'}
          </button>
        </>
      ) : (
        <>
          <div className="rail-study-head">
            <div>
              <div className="eyebrow">LIBRARY</div>
              <h1>What to study.</h1>
            </div>
            <div className="rail-head-actions">
              {current ? (
                <button type="button" className="heading-repertoire-btn" onClick={() => onBrowseChange?.(false)}>Back to story</button>
              ) : null}
              {onClose ? (
                <button type="button" className="library-close-btn" onClick={onClose} aria-label="Close library">Close</button>
              ) : null}
            </div>
          </div>
          <p className="rail-intro">Books first (MCO + Reassess). Games and Lichess stay in their own lanes.</p>

          <div className="topic-chip-row book-chip-row" role="tablist" aria-label="Library lanes">
            {STUDY_LANES.map((item) => {
              const count = item.id === 'puzzles' ? allBookPuzzles().length : lessonsForLane(lessons, item.id).length
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={item.id === shelfLane}
                  className={`topic-chip${item.id === shelfLane ? ' active' : ''}`}
                  onClick={() => openLane(item.id)}
                  disabled={count === 0 && item.id !== 'lichess' && item.id !== 'puzzles'}
                >
                  {item.short}
                  {count ? <span className="chip-count">{count}</span> : null}
                </button>
              )
            })}
          </div>

          {shelfLane === 'puzzles' ? (
            <PuzzleShelf
              activeId={activePuzzleId}
              chapterFilter={lesson?.title || null}
              onStart={(puzzle) => {
                onStartBookPuzzle?.(puzzle)
                onBrowseChange?.(false)
              }}
            />
          ) : null}

          {shelfLane === 'books' ? (
            <>
              <div className="topic-chip-row" role="tablist" aria-label="Books">
                {STUDY_BOOKS.map((item) => {
                  const count = lessonsForBook(lessons, item.id).length
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={item.id === shelfBook}
                      className={`topic-chip${item.id === shelfBook ? ' active' : ''}`}
                      onClick={() => openBook(item.id)}
                      disabled={count === 0}
                    >
                      {item.short}
                      {count ? <span className="chip-count">{count}</span> : null}
                    </button>
                  )
                })}
              </div>

              <div className="study-focus-card opening-hub-card">
                <span className="eyebrow">BOOK</span>
                <strong>{bookById(shelfBook).name}</strong>
                <small>{bookById(shelfBook).blurb}</small>
                <span className="study-focus-players">{lessonsForBook(lessons, shelfBook).length} chapter{lessonsForBook(lessons, shelfBook).length === 1 ? '' : 's'}</span>
              </div>

              {shelfBook === 'mco' ? (
                <div className="topic-chip-row" role="tablist" aria-label="MCO openings">
                  {mcoTopics.map((id) => {
                    const item = topicById(id)
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={item.id === shelfTopic}
                        className={`topic-chip${item.id === shelfTopic ? ' active' : ''}`}
                        onClick={() => openTopic(item.id)}
                      >
                        {item.short}
                      </button>
                    )
                  })}
                </div>
              ) : null}
            </>
          ) : null}

          {shelfLane === 'games' || shelfLane === 'lichess' ? (
            <div className="study-focus-card opening-hub-card">
              <span className="eyebrow">{shelfLane === 'games' ? 'MODEL GAMES' : 'YOUR GAMES'}</span>
              <strong>{laneById(shelfLane).name}</strong>
              <small>{laneById(shelfLane).blurb}</small>
              <span className="study-focus-players">{lessonsForLane(lessons, shelfLane).length} game{lessonsForLane(lessons, shelfLane).length === 1 ? '' : 's'}</span>
            </div>
          ) : null}

          {shelfLane === 'lichess' ? (
            <div className="lichess-rail-card">
              <span className="eyebrow">LICHESS</span>
              <strong>{lichessUsername ? `@${lichessUsername}` : 'Not linked yet'}</strong>
              <button type="button" className="plan-play-button" disabled={lichessSyncing} onClick={() => onSyncLichess?.()}>
                {lichessSyncing ? 'Syncing…' : lichessUsername ? 'Sync recent games' : 'Link & sync'}
              </button>
              {lichessMessage ? <small>{lichessMessage}</small> : null}
              {!lichessUsername ? (
                <small>Sync when ready — imports stay separate from book chapters.</small>
              ) : null}
            </div>
          ) : null}

          {shelfLane !== 'puzzles' ? (
          <div className="topic-chapter-list" aria-label={`${laneById(shelfLane).short} list`}>
            <span className="course-select-label">
              {shelfLane === 'books' && shelfBook === 'mco'
                ? `CHAPTERS · ${topicById(shelfTopic).short.toUpperCase()}`
                : shelfLane === 'books'
                  ? `CHAPTERS · ${bookById(shelfBook).short.toUpperCase()}`
                  : shelfLane === 'games'
                    ? 'MODEL GAMES'
                    : 'IMPORTED GAMES'}
            </span>
            {chapterItems.map((item) => {
              const active = item.id === selectedId
              const done = progress.completedLessonIds.includes(item.id)
              const kind = chapterKindForLesson(item)
              const label = kind === 'book-chapter' && bookIdForShelf(item) === 'mco'
                ? chapterLabel(item, topicIdForLesson(item))
                : item.title.replace(/\s*\(MCO.*?\)\s*/i, '').slice(0, 48)
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`study-shelf-item${active ? ' current' : ''}${done ? ' studied' : ''}`}
                  onClick={() => { onBrowseChange?.(false); onSelectLesson(item.id) }}
                >
                  <span className="study-shelf-mark">{done ? <Check size={12} /> : kind === 'book-chapter' ? '📖' : '♟'}</span>
                  <span>
                    <strong>{label}</strong>
                    <small>{item.takeaway.slice(0, 72) || item.subtitle}</small>
                  </span>
                </button>
              )
            })}
            {!chapterItems.length ? (
              <p className="rail-author-empty">
                {shelfLane === 'lichess' ? 'No imported games yet — sync Lichess above.' : 'Nothing in this lane yet.'}
              </p>
            ) : null}
          </div>
          ) : null}

          <SystemBackupCard />

          <div className="streak-card">
            <strong>{studied}</strong>
            <span>chapters marked studied</span>
            <small>{progress.accuracy}% move accuracy</small>
          </div>
        </>
      )}
    </aside>
  )
}

function SystemBackupCard() {
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState<'export' | 'import' | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  async function exportBackup() {
    setBusy('export')
    setMessage(null)
    try {
      const res = await fetch('/api/backup')
      if (!res.ok) {
        const data = await res.json().catch(() => ({})) as { error?: string }
        throw new Error(data.error || 'Export failed.')
      }
      const blob = await res.blob()
      const disposition = res.headers.get('Content-Disposition') || ''
      const match = /filename="([^"]+)"/.exec(disposition)
      const name = match?.[1] || `atelier-backup-${new Date().toISOString().slice(0, 19)}.json`
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = name
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
      setMessage('Full database exported.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Export failed.')
    } finally {
      setBusy(null)
    }
  }

  async function importBackup(file: File) {
    if (!window.confirm('Import replaces lessons, study trees, books, puzzles, and progress on this system. Continue?')) {
      return
    }
    setBusy('import')
    setMessage(null)
    try {
      const form = new FormData()
      form.set('file', file)
      const res = await fetch('/api/backup', { method: 'POST', body: form })
      const data = await res.json().catch(() => ({})) as { error?: string; counts?: Record<string, number> }
      if (!res.ok) throw new Error(data.error || 'Import failed.')
      const lessons = data.counts?.lessons ?? '?'
      const nodes = data.counts?.study_nodes ?? '?'
      setMessage(`Restored ${lessons} lessons · ${nodes} nodes. Reloading…`)
      window.setTimeout(() => window.location.reload(), 700)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Import failed.')
      setBusy(null)
    }
  }

  return (
    <div className="lichess-rail-card system-backup-card">
      <span className="eyebrow">SYSTEM</span>
      <strong>Database backup</strong>
      <small>Export the whole curriculum so you can restore a blank system later.</small>
      <div className="system-backup-actions">
        <button type="button" className="plan-play-button" disabled={!!busy} onClick={() => void exportBackup()}>
          {busy === 'export' ? 'Exporting…' : 'Export database'}
        </button>
        <button
          type="button"
          className="plan-secondary-button"
          disabled={!!busy}
          onClick={() => fileRef.current?.click()}
        >
          {busy === 'import' ? 'Importing…' : 'Import into blank'}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) void importBackup(file)
          }}
        />
      </div>
      {message ? <small role="status">{message}</small> : null}
    </div>
  )
}


export function ModePanel(props: {
  mode: StudioMode
  returnMode?: StudioMode
  onModeChange?: (mode: StudioMode) => void
  onLeaveNotes?: () => void
  lesson?: LessonSummary
  lessons: LessonSummary[]
  onSelectLesson: (id: string) => void
  candidates: Move[]
  onExploreMove: (move: Move) => void
  onExploreSan?: (san: string) => void
  onExploreBack?: () => void
  onExploreForward?: () => void
  onExploreMainline?: () => void
  canExploreBack?: boolean
  canExploreForward?: boolean
  variations: StudyNode[]
  onVariation: (id: string) => void
  trainingSolved: boolean
  trainingFeedback: string
  trainingSource?: string
  trainingSourceLessonId?: string | null
  trainingPlanWhy?: string
  trainingRelatedMaterials?: { id: string; title: string; subtitle?: string }[]
  trainingOpenings?: string[]
  trainingOpening?: string
  onTrainingOpening?: (opening: string) => void
  trainingPhase?: 'middlegame' | 'endgame'
  onTrainingPhase?: (phase: 'middlegame' | 'endgame') => void
  puzzle: PuzzleSpec | null
  onResetTraining: () => void
  onGeneratePuzzle: () => void
  generatingPuzzle?: boolean
  studyLessonTitle?: string | null
  onClose?: () => void
  analysisText: string
  researchText: string
  explanation: string
  engineEval?: { whiteCp: number | null; mate: number | null; bestSan: string | null }
  evalAnalyzing?: boolean
  evalDepth?: number
  masterMoves?: { san: string; white: number; black: number }[]
  masterGames?: { id: string | null; white: string; black: string; year: number | null; winner: string | null; san: string | null }[]
  /** Current ply — used to hide noisy extras until kids are deeper in the line. */
  studyPly?: number
  /** Prefer this over studyPly alone — board slides reset ply to 0 on mid-line FENs. */
  showSamePosition?: boolean
  sampleGameLabel?: string | null
  onEnterSampleGame?: (game: { id: string | null; white: string; black: string; year: number | null; san: string | null }) => void
  onReturnToRepertoire?: () => void
  onExplain: () => void
  middlegameIdeas?: string
  middlegameItems?: MiddlegamePlan[]
  middlegameStatus?: string
  previewPlanKey?: string | null
  previewVariationId?: string | null
  onPreviewPlan?: (plan: MiddlegamePlan | null, variationId?: string | null) => void
  onFocusBoard?: () => void
  onRefreshMiddlegame?: () => void
  onPlayIdea?: (plan: MiddlegamePlan, variationId?: string | null) => void
  coachQuota?: { used: number; limit: number; remaining: number; warn: boolean; blocked: boolean; resetsInMs?: number } | null
  annotationColor: AnnotationColor
  onAnnotationColor: (color: AnnotationColor) => void
  annotationSymbol: AnnotationSymbol
  onAnnotationSymbol: (symbol: AnnotationSymbol) => void
  commentSquare: Square | null
  comments: CommentNote[]
  onAddComment: (text: string) => void
  onImportPgn: (pgn: string) => string | null
  onLoadSample: () => void
  playing: boolean
  onTogglePlay: () => void
  studyMeta?: { event?: string; opening?: string; chapterUrl?: string; white?: string; black?: string } | null
}) {
  const [commentDraft, setCommentDraft] = useState('')
  const [pgnDraft, setPgnDraft] = useState('')
  const [pgnNotice, setPgnNotice] = useState('')
  const [openPlanKey, setOpenPlanKey] = useState<string | null>(null)
  const [planTabs, setPlanTabs] = useState<Record<string, 'overview' | 'variations'>>({})
  const [focusPlanIndex, setFocusPlanIndex] = useState(0)
  const planRailRef = useRef<HTMLDivElement | null>(null)
  const lesson = props.lesson
  const hubTopicId = lesson ? topicIdForLesson(lesson) : null
  const hubKind = lesson ? chapterKindForLesson(lesson) : 'model-game'
  const hubIsOpening = hubKind === 'book-chapter' && hubTopicId !== 'strategy' && hubTopicId !== 'games'
  const panelTitle = {
    learn: 'A moment to think',
    book: hubKind === 'book-chapter'
      ? (hubIsOpening ? `${topicById(hubTopicId!).short} tools` : 'Book tools')
      : hubKind === 'model-game' ? 'Game tools' : 'Import tools',
    explorer: 'Try another line',
    training: hubIsOpening ? `Drill ${topicById(hubTopicId!).short}` : 'Position challenge',
    analysis: 'Position analysis',
    annotations: 'Your study notes',
  }[props.mode]
  const leaveLabel = props.returnMode === 'book' ? 'Book' : props.returnMode === 'explorer' ? 'Explore' : props.returnMode === 'training' ? 'Train' : 'Analysis'
  const showStudyTabs = props.mode === 'analysis' || props.mode === 'annotations' || props.mode === 'book' || props.mode === 'explorer' || props.mode === 'training'
  const plans = props.middlegameItems ?? []
  const focusedPlan = plans[Math.min(focusPlanIndex, Math.max(0, plans.length - 1))] ?? null

  useEffect(() => {
    const list = props.middlegameItems ?? []
    if (!list.length) {
      setFocusPlanIndex(0)
      setOpenPlanKey(null)
      return
    }
    const previewIndex = props.previewPlanKey ? list.findIndex((idea) => planKey(idea) === props.previewPlanKey) : -1
    if (previewIndex >= 0) setFocusPlanIndex(previewIndex)
  }, [props.middlegameItems, props.previewPlanKey])

  function submitComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!commentDraft.trim()) return
    props.onAddComment(commentDraft.trim())
    setCommentDraft('')
  }

  function planTabFor(key: string) {
    return planTabs[key] ?? 'overview'
  }

  function selectPlan(idea: MiddlegamePlan, index: number, variationId?: string | null) {
    setFocusPlanIndex(index)
    setOpenPlanKey(planKey(idea))
    setPlanTabs((current) => ({ ...current, [planKey(idea)]: current[planKey(idea)] ?? 'overview' }))
    props.onPreviewPlan?.(idea, variationId ?? idea.variations[0]?.id ?? null)
    props.onFocusBoard?.()
    const rail = planRailRef.current
    const card = rail?.children[index] as HTMLElement | undefined
    card?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
  }

  return (
    <aside className="coach-panel" id="study-coach-panel" aria-label={`${panelTitle} panel`}>
      <div className="coach-header">
        <span className="coach-icon">{props.mode === 'book' ? <BookOpen /> : props.mode === 'explorer' ? <Compass /> : props.mode === 'training' ? <Target /> : props.mode === 'analysis' ? <Sparkles /> : props.mode === 'annotations' ? <WandSparkles /> : <Lightbulb />}</span>
        <span><small>{props.mode === 'annotations' ? 'NOTES' : props.mode.toUpperCase()}</small><strong>{panelTitle}</strong></span>
        {props.onClose ? (
          <button type="button" className="coach-close-btn" onClick={props.onClose} aria-label="Close tools">
            Done
          </button>
        ) : (
          <span className="coach-online" />
        )}
      </div>
      {showStudyTabs && props.onModeChange ? (
        <div className="panel-mode-tabs" role="tablist" aria-label="Study panel">
          <button type="button" role="tab" className={props.mode === 'book' || props.mode === 'explorer' ? 'active' : ''} aria-selected={props.mode === 'book' || props.mode === 'explorer'} onClick={() => props.onModeChange?.('explorer')}>Line</button>
          <button type="button" role="tab" className={props.mode === 'training' ? 'active' : ''} aria-selected={props.mode === 'training'} onClick={() => props.onModeChange?.('training')}>Quiz</button>
          <button type="button" role="tab" className={props.mode === 'analysis' ? 'active' : ''} aria-selected={props.mode === 'analysis'} onClick={() => props.onModeChange?.('analysis')}>Engine</button>
          <button type="button" role="tab" className={props.mode === 'annotations' ? 'active' : ''} aria-selected={props.mode === 'annotations'} onClick={() => props.onModeChange?.('annotations')}>Notes</button>
        </div>
      ) : null}
      {props.mode === 'learn' && <div className="coach-message"><p>{lesson?.copy}</p><p><strong>{lesson?.takeaway}</strong></p></div>}
      {props.mode === 'book' && (() => {
        const topicId = lesson ? topicIdForLesson(lesson) : 'games'
        const topic = topicById(topicId)
        const kind = lesson ? chapterKindForLesson(lesson) : 'model-game'
        const isBookChapter = kind === 'book-chapter'
        const isOpeningTopic = isBookChapter && topicId !== 'strategy' && topicId !== 'games'
        const drillOpening = topicId === 'bird' ? 'Bird Opening'
          : topicId === 'london' ? 'London System'
            : topicId === 'italian' ? 'Italian Game'
              : topicId === 'caro' ? 'Caro-Kann Defense'
                : topicId === 'french' ? 'French Defense'
                  : topicId === 'scandinavian' ? 'Scandinavian Defense'
                  : (props.studyMeta?.opening || props.trainingOpening || '')
        return (
        <div className={`book-reader tools-book-panel${isOpeningTopic ? ' opening-hub' : ''}`}>
          <div className="opening-hub-banner">
            <span className="eyebrow">{isOpeningTopic ? topic.short.toUpperCase() : (lesson ? studyEyebrowForLesson(lesson) : 'STUDY')}</span>
            <strong>{isOpeningTopic && lesson ? chapterLabel(lesson, topicId) : (lesson?.title || 'Chapter')}</strong>
            <small>
              {isOpeningTopic
                ? 'Same-position games and a chapter quiz live here.'
                : isBookChapter
                  ? 'Read the story on the board side — tools stay optional.'
                  : kind === 'model-game'
                    ? 'Follow the model game next to the board.'
                    : 'Annotate if you like — books stay in Library.'}
            </small>
          </div>

          {props.variations.length > 1 ? (
            <div className="opening-branches">
              <span className="eyebrow">BRANCHES HERE</span>
              <div className="candidate-list">
                {props.variations.map((node) => (
                  <button key={node.id} type="button" onClick={() => props.onVariation(node.id)}>
                    <span className="candidate-rank">{node.isMainline ? 'ML' : 'V'}</span>
                    <strong>{node.san}</strong>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="opening-games-empty">No side lines on this move. Use Next under the board to keep reading.</p>
          )}

          {isOpeningTopic && (props.showSamePosition || props.sampleGameLabel || (props.studyPly ?? 0) >= 1) ? (
            <div className="opening-games-card phone-merge-card" aria-live="polite">
              <div className="opening-games-head">
                <span className="eyebrow">GAMES IN THIS LINE</span>
                {props.sampleGameLabel ? (
                  <button type="button" className="middlegame-refresh" onClick={() => props.onReturnToRepertoire?.()}>Back to study</button>
                ) : (
                  <small className="opening-games-count">{Math.min(props.masterGames?.length ?? 0, 3) || '0'} games</small>
                )}
              </div>
              {props.sampleGameLabel ? (
                <p className="opening-games-active">Merged <strong>{props.sampleGameLabel}</strong> onto this spot — step moves, then return.</p>
              ) : null}
              {(props.masterGames?.length ?? 0) > 0 ? (
                <ul className="opening-games-list chip-row">
                  {props.masterGames!.slice(0, 3).map((game, index) => {
                    const shortWhite = game.white.split(',')[0] || game.white
                    const shortBlack = game.black.split(',')[0] || game.black
                    const label = `${shortWhite}–${shortBlack}${game.year ? ` ’${String(game.year).slice(-2)}` : ''}`
                    return (
                      <li key={game.id || `${game.white}-${game.black}-${index}`}>
                        <button
                          type="button"
                          onClick={() => props.onEnterSampleGame?.(game)}
                          disabled={!game.id && !game.san}
                        >
                          <strong>{label}</strong>
                          <small>{game.san ? game.san : game.winner ? `${game.winner} won` : 'open'}</small>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className="opening-games-empty">No related games for this exact spot yet.</p>
              )}
            </div>
          ) : null}

          {isOpeningTopic ? (
            <div className="opening-drill-card">
              <span className="eyebrow">DRILL</span>
              <p>Generate a puzzle from this chapter’s material, then open the study links to see how the line was taught.</p>
              <button
                type="button"
                className="plan-play-button"
                onClick={() => {
                  if (drillOpening) props.onTrainingOpening?.(drillOpening)
                  props.onModeChange?.('training')
                  props.onGeneratePuzzle?.()
                }}
              >
                Generate from {topic.short}
              </button>
            </div>
          ) : null}

          <div className="middlegame-panel compact-plans">
            <div className="middlegame-head">
              <span className="eyebrow">{isOpeningTopic ? 'PLANS AFTER THE OPENING' : 'MIDDLEGAME PLANS'}</span>
              {props.onRefreshMiddlegame && !props.coachQuota?.blocked ? (
                <button type="button" className="middlegame-refresh" onClick={props.onRefreshMiddlegame}>Refresh</button>
              ) : null}
            </div>
            {isOpeningTopic ? (
              <p className="middlegame-blurb">Stay on the repertoire first. Coach plans appear once you are deeper in the line.</p>
            ) : (
              <p className="middlegame-blurb">Swipe ideas · tap to paint the board · Play runs the line with Groq arrows.</p>
            )}
            {props.coachQuota ? (
              <div className={`coach-quota${props.coachQuota.blocked ? ' blocked' : props.coachQuota.warn ? ' warn' : ''}`} role="status" aria-live="polite">
                <strong>Groq {props.coachQuota.used}/{props.coachQuota.limit}</strong>
                <div className="coach-quota-meter" aria-hidden="true"><span style={{ width: `${Math.min(100, (props.coachQuota.used / props.coachQuota.limit) * 100)}%` }} /></div>
                <span>
                  {props.coachQuota.blocked
                    ? `Hourly limit reached. Try again in about ${Math.max(1, Math.ceil((props.coachQuota.resetsInMs ?? 3_600_000) / 60_000))} min.`
                    : `${props.coachQuota.remaining} coach calls left this hour.`}
                </span>
              </div>
            ) : null}
            {plans.length > 0 ? (
              <>
                <div className="plan-rail" ref={planRailRef} role="list" aria-label="Middlegame ideas">
                  {plans.map((idea, index) => {
                    const key = planKey(idea)
                    const active = focusedPlan ? planKey(focusedPlan) === key : index === 0
                    return (
                      <button
                        key={key}
                        type="button"
                        role="listitem"
                        className={`plan-rail-card${active ? ' active' : ''}`}
                        onClick={() => selectPlan(idea, index)}
                      >
                        <span className="middlegame-san">{idea.san}</span>
                        <strong>{idea.title}</strong>
                        <small>{idea.why || idea.plan}</small>
                        {idea.themes?.length ? (
                          <span className="middlegame-themes">{idea.themes.slice(0, 2).map((theme) => <span key={theme}>{theme}</span>)}</span>
                        ) : null}
                      </button>
                    )
                  })}
                </div>
                <div className="plan-rail-dots" aria-hidden="true">
                  {plans.map((idea, index) => (
                    <button key={planKey(idea)} type="button" className={focusPlanIndex === index ? 'active' : ''} onClick={() => selectPlan(idea, index)} />
                  ))}
                </div>
                {focusedPlan ? (() => {
                  const key = planKey(focusedPlan)
                  const tab = planTabFor(key)
                  const activeVariation = props.previewPlanKey === key
                    ? (focusedPlan.variations.find((item) => item.id === props.previewVariationId) ?? focusedPlan.variations[0])
                    : focusedPlan.variations[0]
                  return (
                    <article className="middlegame-card open focused-plan">
                      <div className="middlegame-detail">
                        <div className="plan-tabs" role="tablist" aria-label={`${focusedPlan.title} sections`}>
                          <button type="button" role="tab" aria-selected={tab === 'overview'} className={tab === 'overview' ? 'active' : ''} onClick={() => setPlanTabs((current) => ({ ...current, [key]: 'overview' }))}>Overview</button>
                          <button type="button" role="tab" aria-selected={tab === 'variations'} className={tab === 'variations' ? 'active' : ''} onClick={() => setPlanTabs((current) => ({ ...current, [key]: 'variations' }))}>
                            Variations{focusedPlan.variations.length > 1 ? ` · ${focusedPlan.variations.length}` : ''}
                          </button>
                        </div>
                        {tab === 'overview' ? (
                          <div className="plan-overview" role="tabpanel">
                            <span className="plan-step-label">1 · Highlight the moves</span>
                            <div className="playable-line" aria-label="Main line">
                              {focusedPlan.line.map((san, index) => (
                                <button
                                  key={`${san}-${index}`}
                                  type="button"
                                  className="playable-san"
                                  onClick={() => {
                                    props.onPreviewPlan?.(focusedPlan, null)
                                    props.onFocusBoard?.()
                                    if (index === focusedPlan.line.length - 1) props.onPlayIdea?.(focusedPlan, null)
                                  }}
                                >
                                  {san}
                                </button>
                              ))}
                            </div>
                            <div className="plan-plain-box">
                              <span className="plan-step-label">2 · In plain words</span>
                              <p>{focusedPlan.plain || focusedPlan.why || focusedPlan.plan}</p>
                            </div>
                            {(focusedPlan.detail || focusedPlan.source) ? (
                              <details className="plan-deeper">
                                <summary>Deeper notes</summary>
                                {focusedPlan.why && focusedPlan.why !== focusedPlan.plain ? <p className="plan-why"><strong>Why now.</strong> {focusedPlan.why}</p> : null}
                                {focusedPlan.detail && focusedPlan.detail !== focusedPlan.plain ? <p className="plan-detail-copy">{focusedPlan.detail}</p> : null}
                                {focusedPlan.source ? <span className="middlegame-source">via {focusedPlan.source.title}</span> : null}
                              </details>
                            ) : null}
                            <div className="plan-actions">
                              <button type="button" className="plan-play-button" onClick={() => props.onPlayIdea?.(focusedPlan, null)}>Play on board</button>
                              <button type="button" className="plan-secondary-button" onClick={() => setPlanTabs((current) => ({ ...current, [key]: 'variations' }))}>Variations</button>
                            </div>
                          </div>
                        ) : (
                          <div className="plan-variations" role="tabpanel">
                            <div className="variation-tabs" role="tablist" aria-label="Plan variations">
                              {focusedPlan.variations.map((variation) => (
                                <button
                                  key={variation.id}
                                  type="button"
                                  role="tab"
                                  className={activeVariation?.id === variation.id ? 'active' : ''}
                                  aria-selected={activeVariation?.id === variation.id}
                                  onClick={() => {
                                    props.onPreviewPlan?.(focusedPlan, variation.id)
                                    props.onFocusBoard?.()
                                  }}
                                >
                                  {variation.label}
                                </button>
                              ))}
                            </div>
                            {activeVariation ? (
                              <div className="variation-panel">
                                <span className="plan-step-label">1 · Moves</span>
                                <div className="playable-line">
                                  {activeVariation.line.map((san, index) => (
                                    <button key={`${activeVariation.id}-${san}-${index}`} type="button" className="playable-san" onClick={() => props.onPlayIdea?.(focusedPlan, activeVariation.id)}>{san}</button>
                                  ))}
                                </div>
                                <div className="plan-plain-box">
                                  <span className="plan-step-label">2 · In plain words</span>
                                  <p>{activeVariation.note || focusedPlan.plain}</p>
                                </div>
                                <button type="button" className="plan-play-button" onClick={() => props.onPlayIdea?.(focusedPlan, activeVariation.id)}>Play this variation</button>
                              </div>
                            ) : null}
                          </div>
                        )}
                      </div>
                    </article>
                  )
                })() : null}
                <p className="middlegame-status">{props.middlegameStatus || 'Swipe ideas · play the line on the board.'}</p>
              </>
            ) : (
              <p className="middlegame-status">{props.middlegameStatus || 'Plans load as you step into the position…'}</p>
            )}
          </div>

          {!isOpeningTopic && props.comments.filter((comment) => comment.text.trim()).length > 0 && (
            <div className="book-commentary"><span className="eyebrow">AT THIS POSITION</span>{props.comments.filter((comment) => comment.text.trim()).map((comment) => <p key={`${comment.square}-${comment.text}`}>{comment.text}</p>)}</div>
          )}
          {!isOpeningTopic ? (
            <div className="book-actions-row">
              <button type="button" className="book-sample-button" onClick={props.onTogglePlay}>{props.playing ? 'Pause' : 'Play the line'}</button>
              {props.studyMeta?.chapterUrl && <a className="book-sample-button" href={props.studyMeta.chapterUrl} target="_blank" rel="noreferrer">Source</a>}
            </div>
          ) : props.studyMeta?.chapterUrl ? (
            <div className="book-actions-row">
              <a className="book-sample-button" href={props.studyMeta.chapterUrl} target="_blank" rel="noreferrer">Source</a>
            </div>
          ) : null}
          <details className="book-pgn-import"><summary>Import annotated PGN</summary><form onSubmit={(event) => { event.preventDefault(); const error = props.onImportPgn(pgnDraft); setPgnNotice(error || 'Annotated PGN loaded.'); if (!error) setPgnDraft('') }}><textarea value={pgnDraft} onChange={(event) => setPgnDraft(event.target.value)} placeholder="Paste PGN with comments, variations, [%cal] arrows, or [%csl] highlights" rows={4} /><button type="submit" disabled={!pgnDraft.trim()}>Load into book mode</button>{pgnNotice && <p role="status">{pgnNotice}</p>}</form></details>
        </div>
        )
      })()}
      {props.mode === 'explorer' && <div className="mode-content explorer-panel">
        <p className="mode-intro">Tap a master move to play it on the board. Back reverses; you can branch into a new variation anytime.</p>
        <div className="explorer-nav" role="group" aria-label="Variation navigation">
          <button type="button" onClick={() => props.onExploreBack?.()} disabled={!props.canExploreBack}>← Back</button>
          <button type="button" onClick={() => props.onExploreForward?.()} disabled={!props.canExploreForward}>Forward</button>
          <button type="button" onClick={() => props.onExploreMainline?.()}>Main line</button>
        </div>

        {(props.masterMoves?.length ?? 0) > 0 ? (
          <div className="explorer-masters">
            <span className="eyebrow">MASTER MOVES</span>
            <div className="candidate-list explorer-move-list">
              {props.masterMoves!.map((move) => {
                const total = Math.max(1, move.white + move.black)
                const verbose = props.candidates.find((item) => item.san === move.san)
                return (
                  <button
                    key={move.san}
                    type="button"
                    className="explorer-move"
                    onClick={() => {
                      if (verbose) props.onExploreMove(verbose)
                      else props.onExploreSan?.(move.san)
                      props.onFocusBoard?.()
                    }}
                  >
                    <strong>{move.san}</strong>
                    <span className="explorer-move-bar" aria-hidden="true"><i style={{ width: `${Math.round((move.white / total) * 100)}%` }} /></span>
                    <span className="candidate-path">{Math.round((move.white / total) * 100)}% W · {move.white + move.black} games</span>
                  </button>
                )
              })}
            </div>
          </div>
        ) : (
          <div className="explorer-masters">
            <span className="eyebrow">PRACTICAL MOVES</span>
            <div className="candidate-list explorer-move-list">
              {props.candidates
                .filter((move) => !/^(a3|a4|a5|a6|h3|h4|h5|h6)$/.test(move.san))
                .slice(0, 6)
                .map((move) => (
                  <button key={`${move.from}${move.to}${move.san}`} type="button" className="explorer-move" onClick={() => props.onExploreMove(move)}>
                    <strong>{move.san}</strong>
                    <span className="candidate-path">{move.from}→{move.to}</span>
                  </button>
                ))}
            </div>
          </div>
        )}

        {props.variations.length > 1 ? (
          <div className="explorer-branches">
            <span className="eyebrow">BRANCHES HERE</span>
            <div className="candidate-list">
              {props.variations.map((node) => (
                <button key={node.id} type="button" onClick={() => props.onVariation(node.id)}>
                  <span className="candidate-rank">{node.isMainline ? 'ML' : 'V'}</span>
                  <strong>{node.san}</strong>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {plans.length > 0 ? (
          <div className="middlegame-panel explorer-plans">
            <div className="middlegame-head"><span className="eyebrow">THEORY PLANS</span></div>
            <div className="middlegame-body">
              {plans.slice(0, 3).map((idea, index) => (
                <div key={planKey(idea)} className={`middlegame-card compact${props.previewPlanKey === planKey(idea) ? ' previewing' : ''}`}>
                  <button
                    type="button"
                    className="middlegame-idea"
                    onClick={() => selectPlan(idea, index)}
                  >
                    <span className="middlegame-san">{idea.san}</span>
                    <span>
                      <strong>{idea.title}</strong>
                      <small>{idea.plan || idea.why}</small>
                    </span>
                  </button>
                  <button type="button" className="plan-play-button" onClick={() => props.onPlayIdea?.(idea, idea.variations[0]?.id ?? null)}>Play plan</button>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>}
      {props.mode === 'training' && <div className="mode-content training-panel">
        <div className="training-prompt">
          <span className="training-mark"><Target size={18} /></span>
          <span>
            <strong>{props.puzzle?.prompt ?? 'No verified exercise yet'}</strong>
            <small>
              {props.puzzle
                ? 'Solved progress is saved. Open the material links below to see how the line was taught.'
                : props.studyLessonTitle
                  ? `Puzzles prefer positions from “${props.studyLessonTitle}”, then the wider opening family.`
                  : 'Pick opening + phase, then generate from your study material.'}
            </small>
          </span>
        </div>
        <div className="training-filters">
          <label>
            Opening
            <span className="opening-select-wrap">
              <select value={props.trainingOpening || ''} onChange={(event) => props.onTrainingOpening?.(event.target.value)}>
                {(props.trainingOpenings && props.trainingOpenings.length ? props.trainingOpenings : ['Bird Opening', 'Italian Game', 'Sicilian Defense']).map((opening) => (
                  <option key={opening} value={opening}>{opening}</option>
                ))}
              </select>
              <ChevronDown size={14} aria-hidden="true" />
            </span>
          </label>
          <div className="phase-toggle" role="group" aria-label="Puzzle phase">
            <button type="button" className={props.trainingPhase !== 'endgame' ? 'active' : ''} onClick={() => props.onTrainingPhase?.('middlegame')}>Middlegame</button>
            <button type="button" className={props.trainingPhase === 'endgame' ? 'active' : ''} onClick={() => props.onTrainingPhase?.('endgame')}>Endgame</button>
          </div>
        </div>
        <div className={`training-result${props.trainingSolved ? ' success' : props.trainingFeedback ? ' retry' : ''}`} role="status">
          {props.trainingSolved ? 'Solved. Progress saved.' : props.trainingFeedback || 'Play the move on the board.'}
        </div>
        {(props.trainingSource || props.trainingPlanWhy || props.puzzle?.phase || props.puzzle?.opening || (props.trainingRelatedMaterials?.length ?? 0) > 0) ? (
          <div className="training-context">
            {props.puzzle?.opening ? <p><strong>Opening:</strong> {props.puzzle.opening}</p> : null}
            {props.puzzle?.phase ? <p><strong>Phase:</strong> {props.puzzle.phase}</p> : null}
            {props.trainingSource ? (
              <p>
                <strong>Source:</strong>{' '}
                {props.trainingSourceLessonId ? (
                  <Link href={`/study/${props.trainingSourceLessonId}`} className="training-source-link">{props.trainingSource}</Link>
                ) : (
                  <span>{props.trainingSource}</span>
                )}
              </p>
            ) : null}
            {props.trainingPlanWhy ? <p><strong>Plan:</strong> {props.trainingPlanWhy}</p> : null}
            {(props.trainingRelatedMaterials?.length ?? 0) > 0 ? (
              <div className="training-material-links">
                <span className="eyebrow">STUDY MATERIAL</span>
                <ul>
                  {props.trainingRelatedMaterials!.map((item) => (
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
          </div>
        ) : null}
        <button type="button" className="hint-button" onClick={props.onGeneratePuzzle} disabled={props.generatingPuzzle}>
          <Sparkles />{props.generatingPuzzle ? 'Crafting unique quiz…' : 'Unique quiz from this study'}
        </button>
        <p className="training-quiz-blurb">Standard craft: Stockfish picks the practical move · Groq writes a unique prompt + tip for this exact study spot · streak ★ rewards on solves · wrong tries unlock a free opening tip</p>
        <button type="button" className="hint-button" onClick={props.onResetTraining}><RotateCcw />Reset exercise</button>
      </div>}
      {props.mode === 'analysis' && <div className="mode-content analysis-panel">
        <div className={`analysis-eval-card${props.evalAnalyzing ? ' analyzing' : ''}`}>
          <div className="analysis-eval-top">
            <strong className="analysis-eval-score">{formatEval(props.engineEval?.whiteCp ?? null, props.engineEval?.mate ?? null)}</strong>
            <span>
              {props.evalAnalyzing
                ? `Live · depth ${props.evalDepth || '…'}${props.engineEval?.bestSan ? ` · ${props.engineEval.bestSan}` : ''}`
                : props.engineEval?.bestSan
                  ? `Best ${props.engineEval.bestSan}`
                  : 'Starting live engine…'}
            </span>
          </div>
          <div className="analysis-eval-meter" aria-hidden="true">
            <span style={{ width: `${evalWhiteShare(props.engineEval?.whiteCp ?? null, props.engineEval?.mate ?? null)}%` }} />
          </div>
          <p>{props.analysisText}</p>
        </div>

        {(props.masterMoves?.length ?? 0) > 0 ? (
          <div className="master-move-row" aria-label="Master moves">
            {props.masterMoves!.map((move) => (
              <button
                key={move.san}
                type="button"
                className="master-move-chip"
                onClick={() => {
                  const idea = plans.find((item) => item.san === move.san)
                  if (idea) {
                    props.onPlayIdea?.(idea, idea.variations[0]?.id ?? null)
                    return
                  }
                  const verbose = props.candidates.find((item) => item.san === move.san)
                  if (verbose) props.onExploreMove(verbose)
                  else props.onExploreSan?.(move.san)
                  props.onFocusBoard?.()
                }}
              >
                <strong>{move.san}</strong>
                <small>{move.white + move.black > 0 ? `${Math.round((move.white / Math.max(1, move.white + move.black)) * 100)}%` : '—'}</small>
              </button>
            ))}
          </div>
        ) : (
          <p className="analysis-soft">{props.researchText}</p>
        )}

        {plans.length > 0 ? (
          <div className="analysis-lines">
            <span className="eyebrow">PLAYABLE PLANS</span>
            {plans.map((idea, index) => {
              const key = planKey(idea)
              const active = props.previewPlanKey === key
              const activeVariation = active
                ? (idea.variations.find((item) => item.id === props.previewVariationId) ?? idea.variations[0])
                : idea.variations[0]
              return (
                <article key={key} className={`analysis-line-card${active ? ' active' : ''}`}>
                  <button type="button" className="analysis-line-head" onClick={() => selectPlan(idea, index)}>
                    <span className="middlegame-san">{idea.san}</span>
                    <span>
                      <strong>{idea.title}</strong>
                      <small>{idea.why || idea.plan}</small>
                    </span>
                  </button>
                  {active ? (
                    <div className="analysis-line-body">
                      <span className="plan-step-label">1 · Highlighted line</span>
                      <div className="playable-line">
                        {(activeVariation?.line ?? idea.line).map((san, moveIndex) => (
                          <button
                            key={`${key}-${san}-${moveIndex}`}
                            type="button"
                            className="playable-san"
                            onClick={() => props.onPlayIdea?.(idea, activeVariation?.id ?? null)}
                          >
                            {san}
                          </button>
                        ))}
                      </div>
                      <div className="plan-plain-box">
                        <span className="plan-step-label">2 · In plain words</span>
                        <p>{activeVariation?.note || idea.plain || idea.why || idea.plan}</p>
                      </div>
                      {idea.variations.length > 1 ? (
                        <div className="variation-tabs">
                          {idea.variations.map((variation) => (
                            <button
                              key={variation.id}
                              type="button"
                              className={activeVariation?.id === variation.id ? 'active' : ''}
                              onClick={() => props.onPreviewPlan?.(idea, variation.id)}
                            >
                              {variation.label}
                            </button>
                          ))}
                        </div>
                      ) : null}
                      <button type="button" className="plan-play-button" onClick={() => props.onPlayIdea?.(idea, activeVariation?.id ?? null)}>Play line on board</button>
                    </div>
                  ) : null}
                </article>
              )
            })}
          </div>
        ) : props.explanation ? (
          <div className="analysis-prose" role="status">
            {props.explanation.split(/\n+/).filter(Boolean).map((paragraph) => (
              <p key={paragraph.slice(0, 48)}>{paragraph}</p>
            ))}
          </div>
        ) : null}

        <button type="button" className="hint-button" onClick={props.onExplain} disabled={props.coachQuota?.blocked}>
          <Lightbulb />{plans.length ? 'Refresh plans' : 'Explain the plans'}
        </button>
        <p className="panel-footnote">Tap a line to paint arrows, then Play to animate it — like exploring a PV on Lichess.</p>
      </div>}
      {props.mode === 'annotations' && <div className="mode-content annotation-tools-panel">
        <button type="button" className="leave-notes-button" onClick={() => props.onLeaveNotes?.()}>← Back to {leaveLabel}</button>
        <p className="mode-intro">Draw on the board with a finger or a pointer. Notes stay on this position. Use the Book / Analysis / Notes tabs above to switch.</p>
        <div className="annotation-colors">{annotationHues.map((hue) => <button key={hue.id} type="button" className={`annotation-color color-${hue.id}${props.annotationColor === hue.id ? ' active' : ''}`} aria-label={hue.label} onClick={() => props.onAnnotationColor(hue.id)} />)}</div>
        <div className="symbol-options">{symbols.map((symbol) => <button key={symbol.id} type="button" className={props.annotationSymbol === symbol.id ? 'active' : ''} onClick={() => props.onAnnotationSymbol(symbol.id)}>{symbol.id === 'good' ? '!' : symbol.id === 'question' ? '?' : symbol.id === 'x' ? '×' : '○'}</button>)}</div>
        <div className="comment-target">{props.commentSquare ? `Comment on ${props.commentSquare}` : 'A comment with no square is about the position'}</div>
        <form className="comment-form" onSubmit={submitComment}><textarea value={commentDraft} onChange={(event) => setCommentDraft(event.target.value)} placeholder="Write a thought about this position…" rows={2} /><button type="submit" disabled={!commentDraft.trim()}>Add comment</button></form>
        {props.comments.length > 0 ? (
          <div className="comment-list" aria-label="Notes at this position">
            {props.comments.map((comment) => (
              <p key={`${comment.square ?? 'pos'}-${comment.text}`}>{comment.square ? `${comment.square}: ` : ''}{comment.text}</p>
            ))}
          </div>
        ) : null}
      </div>}
    </aside>
  )
}
