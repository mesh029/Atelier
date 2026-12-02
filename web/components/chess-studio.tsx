'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Chess } from 'chess.js'
import { startTransition, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLiveEval } from '@/hooks/use-live-eval'
import {
  addArrow,
  addNote,
  back,
  createSession,
  createTree,
  currentNode,
  forward,
  goTo,
  playSanMove,
  playUserMove,
  setComment,
  toMainline,
  toggleMark,
  treeFromPgn,
  updateNode,
  fenKey,
  mainlineChild,
  variationsAt,
  visibleLine,
  type AnnotationColor,
  type AnnotationSymbol,
  type LessonSummary,
  type PuzzleSpec,
  type Session,
  type Square,
  type StudyTree,
} from '@atelier/chess'
import type { MiddlegamePlan } from '@/lib/research/plan-types'
import { activePlanLine, planKey, planPlainWords } from '@/lib/research/plan-types'
import { ArrowLeft, ArrowRight, AudioLines, BookOpen, Compass, FlipVertical2, GraduationCap, PanelRight, Moon, Monitor, Pause, Play, RefreshCw, Settings2, Smartphone, Sparkles, Sun, Undo2, Volume2, VolumeX, WandSparkles } from 'lucide-react'
import { recordChessProgress } from '@/app/actions/progress'
import type { ChessProgress } from '@/lib/progress'
import { ChessBoard, type BoardTheme, type PieceStyle, type PieceTheme } from '@/components/chess-board'
import { MoveTree } from '@/components/move-tree'
import { pieceStyleChoices, pieceThemeChoices, PieceStylePreview } from '@/components/piece-sets'
import { ModePanel, ProgressRail, type CommentNote, type StudioMode } from '@/components/studio-panels'
import { chapterLabel, mcoChaptersForTopic, sampleGamesForTopic, topicById, topicIdForLesson } from '@/lib/openings/topics'
import {
  bookIdForLesson,
  chapterKindForLesson,
  lessonsForBook,
  lessonsForKind,
  studyEyebrowForLesson,
} from '@/lib/openings/books'
import { playCheerSound, playFinishSound, playStepSound, playStreakSound, playTryAgainSound } from '@/lib/study/kid-sounds'
import { prepareStudyVoices, speakStudyNote, stopStudyVoice } from '@/lib/study/study-voice'
import { studyReaderPayload } from '@/lib/study/reader-copy'
import { isChapterSlidesComplete, resolveSlideCurriculum } from '@/lib/study/slide-curriculum'
import {
  detectCompactViewport,
  readStoredLayoutMode,
  resolveMobileApp,
  storeLayoutMode,
  syncVisualViewportVars,
  type LayoutMode,
} from '@/lib/ui/compact-viewport'
import { SLIDE_CATALOG } from '@/lib/study/slide-catalog'
import { StudySlides } from '@/components/study-slides'
import { PuzzleSolvePanel, nextBookPuzzle } from '@/components/puzzle-desk'
import { bookPuzzlesForChapter, gradeBookPuzzle, puzzlesFromMainline, type BookPuzzle } from '@/lib/puzzles/book-puzzles'
import { lessonLinksForTitle, primaryLessonIdForTitle } from '@/lib/puzzles/material-links'
import { markPuzzleSolved, readSavedPuzzleIds, togglePuzzleSaved } from '@/lib/puzzles/progress-local'
import { bumpQuizStreak, readQuizStreak, resetQuizStreak } from '@/lib/puzzles/quiz-streak'

const boardThemes: { id: BoardTheme; label: string; light: string; dark: string }[] = [
  { id: 'meadow', label: 'Meadow', light: '#eeeed2', dark: '#55713d' },
  { id: 'ocean', label: 'Harbor', light: '#dce7e8', dark: '#547d88' },
  { id: 'clay', label: 'Terracotta', light: '#f0dfca', dark: '#a66b4b' },
  { id: 'midnight', label: 'Midnight', light: '#cfd6e0', dark: '#3a4658' },
  { id: 'sand', label: 'Sand', light: '#f2e6cf', dark: '#b2895a' },
]
const pieceThemeColors: Record<PieceTheme, { light: string; dark: string }> = {
  classic: { light: '#fffdf4', dark: '#343a31' },
  porcelain: { light: '#ffffff', dark: '#202a35' },
  sage: { light: '#eef3e4', dark: '#533b55' },
  neo: { light: '#f4f1ea', dark: '#2b2f36' },
  ink: { light: '#f8f6f1', dark: '#1a1a1a' },
  walnut: { light: '#f3e2c7', dark: '#4a2f1c' },
}
const pieceValues = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }

/** Short cheers for students — keep language simple like ChessKid. */
const STUDY_CHEERS = [
  'Nice! Keep going ★',
  'You found the idea!',
  'Great reading!',
  'Star move — next!',
  'Yes! Follow the story',
  'Brain power!',
  'Cool — one more!',
]

type Player = { name: string; email: string } | null
type Tool = 'move' | 'arrow' | 'mark' | 'comment'

function nodeHasAuthorNote(comment?: string | null, notes?: { text?: string }[]) {
  const fromComment = Boolean(comment?.replace(/\s*\[%(?:cal|csl)[^\]]*\]/gi, '').trim())
  const fromNotes = Boolean(notes?.some((note) => note.text?.trim()))
  return fromComment || fromNotes
}

export type StudyMeta = {
  event?: string
  opening?: string
  chapterUrl?: string
  white?: string
  black?: string
}


function sanitizeStudyComment(text: string) {
  const cleaned = text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((line) => !/^masters:\s*w\s*\d+/i.test(line))
    .filter((line) => !/^variation atlas\b/i.test(line))
    .filter((line) => !/^opening label:\b/i.test(line))
    .map((line) => line.replace(/^sample master games:\s*/i, 'Games: '))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!cleaned) return ''
  // Keep study notes readable, but allow full Yusupov-length teaching notes.
  if (cleaned.length <= 1600) return cleaned
  const cut = cleaned.slice(0, 1600)
  const at = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('; '), cut.lastIndexOf(', '))
  return `${(at > 200 ? cut.slice(0, at + 1) : cut).trim()}…`
}

export function ChessStudio({
  player,
  initialProgress,
  lessons,
  lessonId,
  owned,
  initialTree,
  initialPuzzle,
  initialMode = 'learn',
  studyMeta = null,
}: {
  player: Player
  initialProgress: ChessProgress
  lessons: LessonSummary[]
  lessonId: string
  owned: boolean
  initialTree: StudyTree
  initialPuzzle: PuzzleSpec | null
  initialMode?: StudioMode
  studyMeta?: StudyMeta | null
}) {
  const router = useRouter()
  const [session, setSession] = useState<Session>(() => createSession(initialTree))
  const [savedId, setSavedId] = useState(owned ? lessonId : '')
  const [tool, setTool] = useState<Tool>('move')
  const [annotationColor, setAnnotationColor] = useState<AnnotationColor>('gold')
  const [annotationSymbol, setAnnotationSymbol] = useState<AnnotationSymbol>('circle')
  const [arrowDraft, setArrowDraft] = useState<Square | null>(null)
  const [commentSquare, setCommentSquare] = useState<Square | null>(null)
  const [selected, setSelected] = useState<Square | null>(null)
  const [legalTargets, setLegalTargets] = useState<Square[]>([])
  const [flipped, setFlipped] = useState(false)
  const [darkMode, setDarkMode] = useState(false)
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('auto')
  const [compactViewport, setCompactViewport] = useState(false)
  const mobileApp = resolveMobileApp(layoutMode, compactViewport)
  const [railOpen, setRailOpen] = useState(false)
  const [coachOpen, setCoachOpen] = useState(false)
  const [showEvalBar, setShowEvalBar] = useState(false)
  const [shelfBrowse, setShelfBrowse] = useState(false)
  const [lichessUsername, setLichessUsername] = useState<string | null>(null)
  const [lichessSyncing, setLichessSyncing] = useState(false)
  const [lichessMessage, setLichessMessage] = useState<string | null>(null)
  const [pieceTheme, setPieceTheme] = useState<PieceTheme>('classic')
  const [pieceStyle, setPieceStyle] = useState<PieceStyle>('staunton')
  const [boardTheme, setBoardTheme] = useState<BoardTheme>('meadow')
  const [showThemes, setShowThemes] = useState(false)
  const [mode, setMode] = useState<StudioMode>(initialMode === 'annotations' ? 'book' : initialMode)
  const [returnMode, setReturnMode] = useState<StudioMode>(initialMode === 'annotations' ? 'book' : initialMode === 'learn' ? 'book' : initialMode)
  const [playing, setPlaying] = useState(false)
  const [puzzle, setPuzzle] = useState<PuzzleSpec | null>(initialPuzzle)
  const [bookPuzzle, setBookPuzzle] = useState<BookPuzzle | null>(null)
  const [puzzleHintLevel, setPuzzleHintLevel] = useState(0)
  const [trainingSolved, setTrainingSolved] = useState(false)
  const [trainingFeedback, setTrainingFeedback] = useState('')
  const [trainingOpenings, setTrainingOpenings] = useState<string[]>([])
  const [trainingOpening, setTrainingOpening] = useState('Bird Opening')
  const [trainingPhase, setTrainingPhase] = useState<'middlegame' | 'endgame'>('middlegame')
  const [trainingSource, setTrainingSource] = useState('')
  const [trainingSourceLessonId, setTrainingSourceLessonId] = useState<string | null>(null)
  const [trainingRelatedMaterials, setTrainingRelatedMaterials] = useState<{ id: string; title: string; subtitle?: string }[]>([])
  const [generatingPuzzle, setGeneratingPuzzle] = useState(false)
  const [savedPuzzleIds, setSavedPuzzleIds] = useState<string[]>([])
  const [quizStreak, setQuizStreak] = useState(0)
  const [quizReward, setQuizReward] = useState<{ title: string; detail: string; stars: number } | null>(null)
  const [trainingPlanWhy, setTrainingPlanWhy] = useState('')
  const [trainingRewardLine, setTrainingRewardLine] = useState('')
  const [progress, setProgress] = useState(initialProgress)
  const [progressNotice, setProgressNotice] = useState('')
  const [researchText, setResearchText] = useState('')
  const [masterMoves, setMasterMoves] = useState<{ san: string; white: number; black: number }[]>([])
  const [masterGames, setMasterGames] = useState<{ id: string | null; white: string; black: string; year: number | null; winner: string | null; san: string | null }[]>([])
  const [sampleGameLabel, setSampleGameLabel] = useState<string | null>(null)
  const repertoireSessionRef = useRef<Session | null>(null)
  const [explainState, setExplainState] = useState('')
  const [bubbleDismissed, setBubbleDismissed] = useState(false)
  const [cheer, setCheer] = useState<string | null>(null)
  const [celebrate, setCelebrate] = useState(false)
  const [slideIndex, setSlideIndex] = useState(0)
  const [unlockedBoardIds, setUnlockedBoardIds] = useState<string[]>([])
  const [visitedPuzzleIds, setVisitedPuzzleIds] = useState<string[]>([])
  const [chapterSolvedPuzzleIds, setChapterSolvedPuzzleIds] = useState<string[]>([])
  const [puzzleMissCount, setPuzzleMissCount] = useState(0)
  const [boardModuleComplete, setBoardModuleComplete] = useState(false)
  const [puzzleModuleComplete, setPuzzleModuleComplete] = useState(false)
  const [classMode, setClassMode] = useState(false)
  const [soundOn, setSoundOn] = useState(true)
  const [voiceOn, setVoiceOn] = useState(false)
  const [moveFeedback, setMoveFeedback] = useState<{ kind: 'wrong' | 'illegal' | 'good'; title: string; detail: string } | null>(null)
  const [wrongSquares, setWrongSquares] = useState<Square[]>([])
  const [hintSquare, setHintSquare] = useState<Square | null>(null)
  const [toolsOpen, setToolsOpen] = useState(false)
  const [middlegameIdeas, setMiddlegameIdeas] = useState('')
  const [middlegameItems, setMiddlegameItems] = useState<MiddlegamePlan[]>([])
  const [middlegameStatus, setMiddlegameStatus] = useState('Follow the story first — bonus tips unlock later.')
  const [middlegameTick, setMiddlegameTick] = useState(0)
  const [coachQuota, setCoachQuota] = useState<{ used: number; limit: number; remaining: number; warn: boolean; blocked: boolean; resetsInMs?: number } | null>(null)
  const [previewPlan, setPreviewPlan] = useState<MiddlegamePlan | null>(null)
  const [previewVariationId, setPreviewVariationId] = useState<string | null>(null)
  const [planPlaying, setPlanPlaying] = useState(false)
  const boardColumnRef = useRef<HTMLDivElement | null>(null)

  const node = currentNode(session)
  const liveEval = useLiveEval(node.fen, true)
  const engineEval = {
    whiteCp: liveEval.whiteCp,
    mate: liveEval.mate,
    bestSan: liveEval.bestSan,
  }
  const engineText = liveEval.analyzing && liveEval.depth > 0
    ? `Stockfish · depth ${liveEval.depth}${liveEval.bestSan ? ` · ${liveEval.bestSan}` : ''} · live`
    : liveEval.bestSan
      ? `Stockfish · ${liveEval.bestSan} · ${liveEval.mate != null ? `M${Math.abs(liveEval.mate)}` : liveEval.whiteCp == null ? '—' : `${liveEval.whiteCp > 0 ? '+' : ''}${(liveEval.whiteCp / 100).toFixed(1)}`} · live`
      : liveEval.ready
        ? 'Stockfish is warming up…'
        : 'Loading live engine…'
  const lesson = lessons.find((item) => item.id === lessonId) ?? lessons[0]
  const curriculum = useMemo(
    () => (lesson ? resolveSlideCurriculum(lesson, SLIDE_CATALOG) : null),
    [lesson],
  )
  const currentSlide = curriculum?.slides[slideIndex] ?? null
  const puzzleDeskOpen = Boolean(bookPuzzle || (mode === 'training' && puzzle))
  /** Without a slide deck, the board stays available; with slides, board modules + active puzzles unlock it. */
  const boardUnlocked = !curriculum
    || puzzleDeskOpen
    || Boolean(currentSlide && currentSlide.kind === 'board')
  const chapterPuzzleSet = useMemo(() => {
    if (!lesson) return [] as BookPuzzle[]
    const catalog = bookPuzzlesForChapter(lesson.title)
    if (catalog.length) return catalog
    const steps: { san: string; comment?: string }[] = []
    let cursor = initialTree.nodes[initialTree.rootId]
    while (cursor) {
      const child = mainlineChild(initialTree, cursor.id)
      if (!child?.san) break
      steps.push({ san: child.san, comment: child.comment || undefined })
      cursor = child
    }
    if (steps.length < 1) return [] as BookPuzzle[]
    const rootFen = initialTree.nodes[initialTree.rootId]?.fen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
    const source = /reassess|silman/i.test(lesson.subtitle || '')
      ? 'reassess' as const
      : /tournament|yusupov/i.test(lesson.subtitle || '')
        ? 'tournament' as const
        : 'mco' as const
    return puzzlesFromMainline({
      chapterTitle: lesson.title,
      chapterSubtitle: lesson.subtitle || '',
      rootFen,
      steps,
      source,
      copy: lesson.copy || lesson.title,
      takeaway: lesson.takeaway || 'Find the practical move that fits this chapter.',
    })
  }, [lesson, initialTree])
  const requiredChapterSolves = useMemo(() => {
    const slideReq = currentSlide?.kind === 'puzzle' ? currentSlide.requirePuzzleSolves : undefined
    const fromSlide = curriculum?.slides.find((s) => s.kind === 'puzzle')?.requirePuzzleSolves
    const need = slideReq ?? fromSlide ?? Math.min(3, Math.max(1, chapterPuzzleSet.length))
    return Math.min(need, Math.max(1, chapterPuzzleSet.length || need))
  }, [chapterPuzzleSet.length, curriculum, currentSlide])
  const activeTopicId = lesson ? topicIdForLesson(lesson) : 'bird'
  const activeTopic = topicById(activeTopicId)
  const chapterKind = lesson ? chapterKindForLesson(lesson) : 'book-chapter'
  const isOpeningTopic = chapterKind === 'book-chapter' && activeTopicId !== 'games' && activeTopicId !== 'strategy'
  const game = useMemo(() => new Chess(node.fen), [node.fen])
  const board = game.board()
  const line = visibleLine(session)
  const previous = line[line.length - 1]
  const notes: CommentNote[] = [
    ...(node.comment ? [{ square: null, text: sanitizeStudyComment(node.comment) }].filter((item) => item.text) : []),
    ...node.notes.map((note) => ({ square: note.square, text: note.text })),
  ]
  useEffect(() => {
    setBubbleDismissed(false)
  }, [node.id])

  useEffect(() => {
    setSlideIndex(0)
    setUnlockedBoardIds([])
    setVisitedPuzzleIds([])
    setChapterSolvedPuzzleIds([])
    setPuzzleMissCount(0)
    setBoardModuleComplete(false)
    setPuzzleModuleComplete(false)
    setCelebrate(false)
  }, [lessonId, curriculum?.id])

  useEffect(() => {
    if (!currentSlide || currentSlide.kind !== 'board') return
    setUnlockedBoardIds((ids) => (ids.includes(currentSlide.id) ? ids : [...ids, currentSlide.id]))
  }, [currentSlide])

  useEffect(() => {
    if (!currentSlide || currentSlide.kind !== 'puzzle') return
    setVisitedPuzzleIds((ids) => (ids.includes(currentSlide.id) ? ids : [...ids, currentSlide.id]))
  }, [currentSlide])

  useEffect(() => {
    if (!isOpeningTopic) return
    setTrainingOpening(topicById(activeTopicId).name)
  }, [activeTopicId, isOpeningTopic])

  const [prefsReady, setPrefsReady] = useState(false)
  useEffect(() => {
    try {
      setDarkMode(window.localStorage.getItem('atelier-dark-mode') === '1')
      setShowEvalBar(window.localStorage.getItem('atelier-show-eval') === '1')
      setClassMode(window.localStorage.getItem('atelier-class-mode') === '1')
      setSoundOn(window.localStorage.getItem('atelier-kid-sound') !== '0')
      setVoiceOn(window.localStorage.getItem('atelier-study-voice') === '1')
      setLayoutMode(readStoredLayoutMode())
      setSavedPuzzleIds(readSavedPuzzleIds())
      setQuizStreak(readQuizStreak().streak)
      prepareStudyVoices()
    } catch { /* ignore */ }
    setPrefsReady(true)
  }, [])

  useEffect(() => {
    if (!prefsReady) return
    try { window.localStorage.setItem('atelier-dark-mode', darkMode ? '1' : '0') } catch { /* ignore */ }
  }, [darkMode, prefsReady])

  useEffect(() => {
    if (!prefsReady) return
    storeLayoutMode(layoutMode)
  }, [layoutMode, prefsReady])

  // Auto phone/desktop layout from live viewport + touch capability (before paint).
  useLayoutEffect(() => {
    if (typeof window === 'undefined') return undefined
    const sync = () => {
      syncVisualViewportVars(window)
      setCompactViewport(detectCompactViewport(window))
    }
    sync()
    const mqNarrow = window.matchMedia('(max-width: 900px)')
    const mqTouch = window.matchMedia('(hover: none) and (pointer: coarse)')
    const mqShort = window.matchMedia('(max-height: 820px)')
    mqNarrow.addEventListener?.('change', sync)
    mqTouch.addEventListener?.('change', sync)
    mqShort.addEventListener?.('change', sync)
    window.addEventListener('resize', sync)
    window.addEventListener('orientationchange', sync)
    window.visualViewport?.addEventListener('resize', sync)
    window.visualViewport?.addEventListener('scroll', sync)
    return () => {
      mqNarrow.removeEventListener?.('change', sync)
      mqTouch.removeEventListener?.('change', sync)
      mqShort.removeEventListener?.('change', sync)
      window.removeEventListener('resize', sync)
      window.removeEventListener('orientationchange', sync)
      window.visualViewport?.removeEventListener('resize', sync)
      window.visualViewport?.removeEventListener('scroll', sync)
    }
  }, [])

  useEffect(() => {
    if (!prefsReady) return
    try { window.localStorage.setItem('atelier-show-eval', showEvalBar ? '1' : '0') } catch { /* ignore */ }
  }, [showEvalBar, prefsReady])

  useEffect(() => {
    if (!prefsReady) return
    try { window.localStorage.setItem('atelier-class-mode', classMode ? '1' : '0') } catch { /* ignore */ }
  }, [classMode, prefsReady])

  useEffect(() => {
    if (!prefsReady) return
    try { window.localStorage.setItem('atelier-kid-sound', soundOn ? '1' : '0') } catch { /* ignore */ }
  }, [soundOn, prefsReady])

  useEffect(() => {
    if (!prefsReady) return
    try { window.localStorage.setItem('atelier-study-voice', voiceOn ? '1' : '0') } catch { /* ignore */ }
    if (!voiceOn) stopStudyVoice()
  }, [voiceOn, prefsReady])

  useEffect(() => {
    if (!classMode || !prefsReady) return
    setCoachOpen(false)
    setShowEvalBar(false)
    setShowThemes(false)
    setTool('move')
    setMode((current) => (current === 'book' || current === 'learn' ? current : 'book'))
  }, [classMode, prefsReady])

  useEffect(() => {
    let cancel = false
    async function bootstrapLichess() {
      try {
        const current = await fetch('/api/lichess').then((r) => r.json())
        if (cancel) return
        const linked = current.link?.username as string | undefined
        if (linked) {
          setLichessUsername(linked)
          setLichessMessage(`Linked as @${linked}. Sync when you want fresh games.`)
        } else {
          setLichessUsername(null)
          setLichessMessage(null)
        }
      } catch {
        if (!cancel) setLichessMessage(null)
      }
    }
    void bootstrapLichess()
    return () => { cancel = true }
  }, [])

  async function syncLichessNow() {
    setLichessSyncing(true)
    try {
      let handle = lichessUsername
      if (!handle) {
        const typed = typeof window !== 'undefined'
          ? window.prompt('Lichess username to sync (public games only)')
          : null
        if (!typed?.trim()) {
          setLichessMessage('No username entered — sync cancelled.')
          setLichessSyncing(false)
          return
        }
        handle = typed.trim()
        await fetch('/api/lichess', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ username: handle }),
        })
        setLichessUsername(handle)
      }
      setLichessMessage('Syncing…')
      const sync = await fetch('/api/lichess', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'sync', max: 25 }),
      }).then((r) => r.json())
      if (sync.error) setLichessMessage(sync.error)
      else {
        setLichessUsername(sync.username || handle)
        setLichessMessage(`Imported ${sync.imported ?? 0} new game${(sync.imported ?? 0) === 1 ? '' : 's'}.`)
        if ((sync.imported ?? 0) > 0) router.refresh()
      }
    } catch {
      setLichessMessage('Sync failed.')
    } finally {
      setLichessSyncing(false)
    }
  }



  useEffect(() => {
    if (!playing) return undefined
    let cancelled = false
    let timer = 0
    let stepping = false
    const clearTimer = () => {
      if (timer) {
        window.clearTimeout(timer)
        timer = 0
      }
    }
    const schedule = (ms: number, fn: () => void) => {
      clearTimer()
      timer = window.setTimeout(fn, ms)
    }
    // One ply at a time — never queue the next step until this one has settled on screen.
    const run = () => {
      if (cancelled || stepping) return
      stepping = true
      setSession((current) => {
        const next = forward(current)
        if (next === current || (next.index === current.index && next.path.length === current.path.length)) {
          queueMicrotask(() => {
            if (cancelled) return
            stepping = false
            setPlaying(false)
            setBoardModuleComplete(true)
            if (curriculum) {
              setCheer('Board module done — keep reading the slides ★')
              if (soundOn) playCheerSound()
            } else {
              setCelebrate(true)
              setCheer('Chapter complete — high five! ★★★')
              if (soundOn) playFinishSound()
            }
            stopStudyVoice()
          })
          return current
        }
        const landed = currentNode(next)
        const hasNote = nodeHasAuthorNote(landed.comment, landed.notes)
        // One piece flies (~340ms), then a clear beat before the next ply.
        const settleMs = 2100
        const noteMs = 3200
        queueMicrotask(() => {
          if (cancelled) {
            stepping = false
            return
          }
          setBubbleDismissed(false)
          if (soundOn && hasNote) playCheerSound()
          else if (soundOn) playStepSound()
          const afterStep = (delay: number) => {
            schedule(delay, () => {
              stepping = false
              run()
            })
          }
          if (voiceOn && hasNote) {
            const note = (landed.comment || '').replace(/\s+/g, ' ').trim()
            speakStudyNote({
              text: note,
              force: true,
              preferCloud: true,
              onEnd: () => { if (!cancelled) afterStep(550) },
              onError: () => { if (!cancelled) afterStep(noteMs) },
            })
          } else {
            afterStep(hasNote ? noteMs : settleMs)
          }
        })
        return next
      })
    }
    schedule(600, () => {
      stepping = false
      run()
    })
    return () => {
      cancelled = true
      clearTimer()
      stopStudyVoice()
    }
  }, [playing, soundOn, voiceOn, curriculum])

  useEffect(() => {
    if (!cheer) return undefined
    const timer = window.setTimeout(() => setCheer(null), 2200)
    return () => window.clearTimeout(timer)
  }, [cheer])

  useEffect(() => {
    if (!celebrate) return undefined
    const timer = window.setTimeout(() => setCelebrate(false), 4200)
    return () => window.clearTimeout(timer)
  }, [celebrate])

  useEffect(() => {
    if (!savedId) return undefined
    const timer = window.setTimeout(() => {
      void fetch(`/api/lessons/${savedId}`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ tree: session.tree }),
      })
    }, 700)
    return () => window.clearTimeout(timer)
  }, [session.tree, savedId])

  useEffect(() => {
    let cancel = false
    void fetch('/api/puzzles?intent=openings')
      .then((response) => response.json())
      .then((data) => {
        if (cancel) return
        const values = Array.isArray(data.openings) ? data.openings.filter((value: unknown): value is string => typeof value === 'string').slice(0, 40) : []
        if (!values.length) return
        setTrainingOpenings(values)
        if (!values.includes(trainingOpening)) setTrainingOpening(values[0]!)
      })
      .catch(() => undefined)
    return () => { cancel = true }
  }, [])

  // At the opening start, peek one ply ahead so SAME POSITION shows useful masters immediately.
  const researchFen = useMemo(() => {
    const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
    if (!isOpeningTopic || node.fen !== START) return node.fen
    const childId = node.childIds.find((id) => session.tree.nodes[id]?.isMainline) ?? node.childIds[0]
    return childId ? (session.tree.nodes[childId]?.fen || node.fen) : node.fen
  }, [isOpeningTopic, node.fen, node.childIds, session.tree.nodes])

  useEffect(() => {
    let cancel = false
    // Master-database context only — live eval comes from in-browser Stockfish.
    void fetch(`/api/research?fen=${encodeURIComponent(researchFen)}`)
      .then(async (response) => {
        const data = await response.json().catch(() => null)
        if (cancel || !data || data.error) {
          if (!cancel) setResearchText('Master database could not be loaded for this position.')
          return
        }
        const moves = (data.explorer?.moves ?? []).slice(0, 6) as { san: string; white: number; black: number }[]
        setMasterMoves(moves)
        const games = Array.isArray(data.explorer?.games)
          ? (data.explorer.games as { id?: string | null; white?: string; black?: string; year?: number | null; winner?: string | null; san?: string | null }[]).slice(0, 5).map((game) => ({
              id: game.id ?? null,
              white: game.white || 'White',
              black: game.black || 'Black',
              year: game.year ?? null,
              winner: game.winner ?? null,
              san: game.san ?? null,
            }))
          : []
        setMasterGames(games)
        const opening = data.explorer?.opening ? `${data.explorer.opening}. ` : ''
        const gameHint = games.length ? ` Games here: ${games.map((g) => `${g.white}–${g.black}`).join(', ')}.` : ''
        setResearchText(`${opening}${moves.length ? `Master choices: ${moves.map((move) => move.san).join(', ')}.` : 'No master games were found for this exact position.'}${gameHint}`)
        if (mode === 'analysis') setExplainState(data.explanation || '')
      })
      .catch(() => {
        if (cancel) return
        setResearchText('Master database could not be loaded for this position.')
      })
    return () => { cancel = true }
  }, [mode, researchFen])

  function focusBoard() {
    boardColumnRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  async function enterSampleGame(game: { id: string | null; white: string; black: string; year: number | null; san: string | null }) {
    focusBoard()
    setPlaying(false)
    setMiddlegameStatus('Loading full sample game…')
    if (!repertoireSessionRef.current) repertoireSessionRef.current = session

    if (game.id) {
      try {
        const response = await fetch(`/api/research/game?id=${encodeURIComponent(game.id)}`)
        const data = await response.json()
        if (data.tree) {
          const next = createSession(data.tree as StudyTree)
          const here = fenKey(node.fen)
          const match = Object.values(next.tree.nodes).find((item) => fenKey(item.fen) === here)
          // Load the entire game; land on the shared repertoire position when possible so study stays seamless.
          setSession(match ? goTo(next, match.id) : next)
          const label = data.label || `${game.white} vs ${game.black}`
          setSampleGameLabel(label)
          setMiddlegameStatus(match
            ? `Full game loaded · ${label}. You are at the position from your repertoire — step forward through the rest, or Prev to rewind the game.`
            : `Full game loaded · ${label}. Step through from the start.`)
          enterMode('book')
          return
        }
        setMiddlegameStatus(data.error || 'Could not load that sample game.')
        return
      } catch {
        setMiddlegameStatus('Could not reach the game export just now.')
      }
    }

    if (game.san) {
      const next = playSanMove(session, game.san)
      if (next) {
        setSession(next)
        setSampleGameLabel(`${game.white} vs ${game.black}${game.year ? ` (${game.year})` : ''}`)
        setMiddlegameStatus('Played the sample-game move from this position. Full PGN was unavailable.')
        return
      }
    }
    setMiddlegameStatus('Could not open that sample game just now.')
  }

  function returnToRepertoire() {
    const saved = repertoireSessionRef.current
    if (saved) {
      setSession(saved)
      repertoireSessionRef.current = null
    } else {
      setSession(createSession(initialTree))
    }
    setSampleGameLabel(null)
    setPlaying(false)
    setMiddlegameStatus('Back on the repertoire — continue without a specific game.')
    enterMode('book')
  }

  const middlegamePlyKey = Math.floor(session.index / 4)

  useEffect(() => {
    if (mode !== 'book' && mode !== 'learn') return undefined
    if (coachQuota?.blocked) {
      setMiddlegameStatus(`Hourly Groq limit reached (${coachQuota.used}/${coachQuota.limit}).`)
      return undefined
    }
    // Opening topics stay move-first: board + why + branches before coach noise.
    const openingStudy = isOpeningTopic || /opening|repertoire|london|bird|italian|caro|french/i.test(`${lesson?.title || ''} ${lesson?.subtitle || ''}`)
    // Keep early plies quiet for kids — board + author story only.
    if (openingStudy && session.index < 6) {
      setMiddlegameItems([])
      setMiddlegameIdeas('')
      setMiddlegameStatus('Read the moves first. Extra tips unlock after a few turns.')
      return undefined
    }
    if (!coachOpen) {
      setMiddlegameStatus('Open Extra tips when you want coach ideas.')
      return undefined
    }
    let cancel = false
    setPreviewPlan(null)
    setMiddlegameItems([])
    setMiddlegameIdeas('')
    setMiddlegameStatus('Gathering master theory + ChessVox / Wikibooks, then asking Groq…')
    const timer = window.setTimeout(() => {
      void fetch('/api/research', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          intent: 'middlegame',
          fen: node.fen,
          sans: visibleLine(session).map((move) => move.san).filter(Boolean),
          opening: studyMeta?.opening || (isOpeningTopic ? activeTopic.name : undefined) || (/^(Bird Opening|London System|Italian Game)/i.exec(lesson?.title || '')?.[1]) || lesson?.subtitle,
          event: studyMeta?.event,
          candidates: [],
        }),
      })
        .then((response) => response.json())
        .then((data) => {
          if (cancel) return
          if (data.quota) setCoachQuota(data.quota)
          if (Array.isArray(data.ideas) && data.ideas.length) {
            setMiddlegameItems(data.ideas as MiddlegamePlan[])
            setMiddlegameIdeas(data.middlegame || '')
            setMiddlegameStatus('Swipe a theory plan · tap Play to run it on the board.')
          } else if (data.middlegame) {
            setMiddlegameItems([])
            setMiddlegameIdeas(data.middlegame)
            setMiddlegameStatus('')
          } else {
            setMiddlegameItems([])
            setMiddlegameStatus(data.unavailable || data.error || 'Middlegame plans unavailable right now.')
          }
        })
        .catch(() => {
          if (!cancel) setMiddlegameStatus('Could not reach the coach just now.')
        })
    }, 850)
    return () => {
      cancel = true
      window.clearTimeout(timer)
    }
  }, [mode, middlegamePlyKey, middlegameTick, node.fen, isOpeningTopic, activeTopic.name, lesson?.title, lesson?.subtitle, studyMeta?.opening, studyMeta?.event, coachQuota?.blocked, coachQuota?.used, coachQuota?.limit, session.index, coachOpen])

  const cloningRef = useRef(false)

  function flashCheer(atPly: number) {
    setCheer(STUDY_CHEERS[atPly % STUDY_CHEERS.length]!)
    if (soundOn) playCheerSound()
  }

  function afterStepForward(nextIndex: number) {
    flashCheer(nextIndex)
    // Keep the board+reader clear — never auto-open the clogged left rail while stepping.
    setCoachOpen(false)
    setShelfBrowse(false)
    setRailOpen(false)
  }

  function finishChapterIfReady(nextSlideIndex: number, boards: string[], puzzles: string[], puzzleDone = puzzleModuleComplete) {
    if (!curriculum) return false
    const ready = isChapterSlidesComplete({
      curriculum,
      slideIndex: nextSlideIndex,
      unlockedBoardIds: boards,
      visitedPuzzleIds: puzzles,
      puzzleModuleComplete: puzzleDone,
    })
    if (!ready) return false
    setCelebrate(true)
    setCheer('All slides done — chapter clear! ★★★')
    if (soundOn) playFinishSound()
    return true
  }

  function markChapterPuzzleSolved(puzzleId: string) {
    setChapterSolvedPuzzleIds((ids) => {
      if (ids.includes(puzzleId)) return ids
      const next = [...ids, puzzleId]
      if (next.length >= requiredChapterSolves) {
        setPuzzleModuleComplete(true)
        setCheer(`Chapter quizzes cleared ${next.length}/${requiredChapterSolves} ★`)
        if (soundOn) playCheerSound()
      } else {
        setCheer(`Quiz progress ${next.length}/${requiredChapterSolves} — keep going`)
      }
      return next
    })
  }

  function exitPuzzleDeskToChapter() {
    setBookPuzzle(null)
    setPuzzle(null)
    setTrainingSolved(false)
    setTrainingFeedback('')
    setPuzzleHintLevel(0)
    setPuzzleMissCount(0)
    setTrainingRelatedMaterials([])
    setQuizReward(null)
    setSession(createSession(initialTree))
    enterMode('book')
    setMode('book')
    setShelfBrowse(false)
    setRailOpen(false)
    setToolsOpen(false)
    setCoachOpen(false)
    if (curriculum) {
      const puzzleIdx = curriculum.slides.findIndex((s) => s.kind === 'puzzle')
      if (puzzleIdx >= 0) setSlideIndex(puzzleIdx)
    }
    const solved = chapterSolvedPuzzleIds.length
    if (puzzleModuleComplete || solved >= requiredChapterSolves) {
      setCheer(`Back to chapter — quizzes ${Math.max(solved, requiredChapterSolves)}/${requiredChapterSolves} done ★`)
    } else {
      setCheer(`Back to chapter — solve ${requiredChapterSolves - solved} more to unlock`)
    }
  }

  function advanceSlide() {
    if (!curriculum) return
    const last = curriculum.slides.length - 1
    if (slideIndex >= last) {
      finishChapterIfReady(slideIndex, unlockedBoardIds, visitedPuzzleIds)
      return
    }
    const nextIndex = slideIndex + 1
    setSlideIndex(nextIndex)
    setBoardModuleComplete(false)
    setPuzzleModuleComplete(false)
    setCelebrate(false)
    const next = curriculum.slides[nextIndex]
    if (next?.kind === 'board') {
      setUnlockedBoardIds((ids) => (ids.includes(next.id) ? ids : [...ids, next.id]))
      setSession(createSession(initialTree))
      setCheer('Board unlocked ★')
      if (soundOn) playCheerSound()
    } else if (next?.kind === 'puzzle') {
      setVisitedPuzzleIds((ids) => (ids.includes(next.id) ? ids : [...ids, next.id]))
      setCheer('Chapter puzzles unlocked ★')
      if (soundOn) playCheerSound()
    } else if (soundOn) {
      playStepSound()
    }
  }

  function continueReadingFromBoard() {
    setBoardModuleComplete(true)
    setPlaying(false)
    setCheer('Continuing the chapter slides…')
    if (soundOn) playCheerSound()
    advanceSlide()
  }

  function continueReadingFromPuzzle() {
    if (chapterSolvedPuzzleIds.length < requiredChapterSolves && chapterPuzzleSet.length > 0) {
      setCheer(`Solve ${requiredChapterSolves - chapterSolvedPuzzleIds.length} more chapter quiz${requiredChapterSolves - chapterSolvedPuzzleIds.length === 1 ? '' : 'zes'} first`)
      openChapterPuzzles()
      return
    }
    setPuzzleModuleComplete(true)
    setCheer('Continuing after puzzles…')
    if (soundOn) playCheerSound()
    advanceSlide()
  }

  function openChapterPuzzles() {
    if (!lesson) return
    const related = chapterPuzzleSet
    if (curriculum) {
      const puzzleSlideIndex = curriculum.slides.findIndex((slide) => slide.kind === 'puzzle')
      if (puzzleSlideIndex >= 0) {
        setSlideIndex(puzzleSlideIndex)
        const puzzleSlide = curriculum.slides[puzzleSlideIndex]!
        setVisitedPuzzleIds((ids) => (ids.includes(puzzleSlide.id) ? ids : [...ids, puzzleSlide.id]))
      }
    } else if (currentSlide?.kind === 'puzzle') {
      setVisitedPuzzleIds((ids) => (ids.includes(currentSlide.id) ? ids : [...ids, currentSlide.id]))
    }
    if (related[0]) {
      const nextUnsolved = related.find((p) => !chapterSolvedPuzzleIds.includes(p.id)) || related[0]
      startBookPuzzle(nextUnsolved)
      setCheer(`Chapter set: ${chapterSolvedPuzzleIds.length}/${requiredChapterSolves} solved · ${related.length} quizzes`)
      return
    }
    setCheer('No solvable chapter quizzes yet — finish a few board moves, then try again')
  }

  function stepBack() {
    setPlaying(false)
    setCelebrate(false)
    setBubbleDismissed(false)
    clearMoveFeedback()
    stopStudyVoice()
    if (soundOn) playStepSound()

    if (curriculum) {
      if (currentSlide?.kind === 'board' && session.index > 0) {
        setBoardModuleComplete(false)
        setSession((current) => {
          const next = back(current)
          if (voiceOn) {
            const landed = currentNode(next)
            const note = (landed.comment || '').replace(/\s+/g, ' ').trim()
            if (note) void speakStudyNote({ text: note, force: true })
          }
          return next
        })
        return
      }
      if (slideIndex > 0) {
        const prevIndex = slideIndex - 1
        setSlideIndex(prevIndex)
        setBoardModuleComplete(false)
        const prev = curriculum.slides[prevIndex]
        if (prev?.kind === 'board') setSession(createSession(initialTree))
        return
      }
    }

    setSession((current) => {
      const next = back(current)
      if (voiceOn) {
        const landed = currentNode(next)
        const note = (landed.comment || '').replace(/\s+/g, ' ').trim()
          || (lesson?.copy || '').replace(/\s+/g, ' ').trim()
        if (note) void speakStudyNote({ text: note, force: true })
      }
      return next
    })
  }

  function stepForward() {
    setPlaying(false)
    setBubbleDismissed(false)
    stopStudyVoice()

    if (curriculum) {
      const onBoard = currentSlide?.kind === 'board'
      const onPuzzle = currentSlide?.kind === 'puzzle'
      const needBoard = Boolean(onBoard && currentSlide?.requireBoardComplete && !boardModuleComplete)
      const needPuzzle = Boolean(onPuzzle && currentSlide?.requirePuzzleVisit && !puzzleModuleComplete)

      if (needPuzzle) {
        setCheer(`Solve ${requiredChapterSolves - chapterSolvedPuzzleIds.length} chapter quiz${requiredChapterSolves - chapterSolvedPuzzleIds.length === 1 ? '' : 'zes'} to continue`)
        openChapterPuzzles()
        return
      }

      if (needBoard) {
        setSession((current) => {
          const next = forward(current)
          if (next === current) {
            setBoardModuleComplete(true)
            setCheer('Board module done — press Next for the rest of the chapter ★')
            if (soundOn) playCheerSound()
            return current
          }
          if (voiceOn) {
            const landed = currentNode(next)
            const note = (landed.comment || '').replace(/\s+/g, ' ').trim()
            if (note) void speakStudyNote({ text: note, force: true })
          }
          const child = mainlineChild(next.tree, currentNode(next).id)
            ?? (currentNode(next).childIds[0] ? next.tree.nodes[currentNode(next).childIds[0]!] : null)
          if (!child) {
            Promise.resolve().then(() => setBoardModuleComplete(true))
          }
          Promise.resolve().then(() => afterStepForward(next.index))
          return next
        })
        return
      }

      if (onBoard) setBoardModuleComplete(true)
      if (onPuzzle && chapterSolvedPuzzleIds.length >= requiredChapterSolves) setPuzzleModuleComplete(true)
      advanceSlide()
      return
    }

    setSession((current) => {
      const next = forward(current)
      if (next === current) {
        setCelebrate(true)
        setCheer('You finished the line — amazing! ★★★')
        if (soundOn) playFinishSound()
        return current
      }
      if (voiceOn) {
        const landed = currentNode(next)
        const note = (landed.comment || '').replace(/\s+/g, ' ').trim()
        if (note) void speakStudyNote({ text: note, force: true })
      }
      Promise.resolve().then(() => afterStepForward(next.index))
      return next
    })
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return
      if (event.key === 'ArrowRight' || event.key === ' ') {
        event.preventDefault()
        stepForward()
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        stepBack()
      } else if (event.key === 'p' || event.key === 'P') {
        event.preventDefault()
        setPlaying((value) => !value)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mobileApp])

  async function ensureOwnedCopy(tree: StudyTree) {
    if (savedId || cloningRef.current) return savedId
    cloningRef.current = true
    try {
      const response = await fetch('/api/lessons', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          title: lesson?.title || tree.title || 'Saved study',
          subtitle: lesson?.subtitle || tree.subtitle || 'YOUR LIBRARY',
          copy: lesson?.copy || '',
          takeaway: lesson?.takeaway || '',
          tree,
          sourceId: lesson?.origin === 'builtin' ? lessonId : undefined,
        }),
      })
      const body = await response.json() as { id?: string; error?: string }
      if (!response.ok || !body.id) {
        setProgressNotice(body.error || 'Could not save your notes just now.')
        return ''
      }
      setSavedId(body.id)
      setProgressNotice('Your notes are saved in this study copy.')
      return body.id
    } catch {
      setProgressNotice('Could not save your notes just now.')
      return ''
    } finally {
      cloningRef.current = false
    }
  }

  async function remember(next: Session, opts?: { persist?: boolean }) {
    setSession(next)
    setSelected(null)
    setLegalTargets([])
    if (opts?.persist && !savedId) {
      void ensureOwnedCopy(next.tree)
    }
  }

  const whiteName = studyMeta?.white || (flipped ? (player?.name ?? 'Guest') : 'White')
  const blackName = studyMeta?.black || (flipped ? 'Black' : (player?.name ?? 'Guest'))
  const topPlayer = flipped ? whiteName : blackName
  const bottomPlayer = flipped ? blackName : whiteName
  const isGuest = !player || player.email === 'guest@local.atelier'

  function enterMode(next: StudioMode, opts?: { allowInClass?: boolean }) {
    if (classMode && !opts?.allowInClass && (next === 'training' || next === 'analysis' || next === 'annotations' || next === 'explorer')) {
      setMode('book')
      setTool('move')
      setCoachOpen(false)
      setToolsOpen(false)
      return
    }
    if (next === 'analysis' || next === 'annotations' || next === 'training' || next === 'explorer') {
      setToolsOpen(true)
      setCoachOpen(true)
    }
    if (next === 'book' || next === 'learn') {
      setToolsOpen(false)
      /* Story stays primary — tools stay closed unless user opens them */
    }
    if (next === 'annotations') {
      if (mode !== 'annotations') setReturnMode(mode === 'learn' ? 'book' : mode)
      setMode('annotations')
      setToolsOpen(true)
      setCoachOpen(true)
      return
    }
    setMode(next)
    setTool('move')
    setReturnMode(next === 'learn' ? 'book' : next)
  }

  function leaveNotes() {
    enterMode(returnMode === 'annotations' ? 'analysis' : returnMode)
  }

  async function playPlan(plan: MiddlegamePlan, variationId?: string | null) {
    if (planPlaying) return
    const chosen = activePlanLine(plan, variationId)
    setPlaying(false)
    setPlanPlaying(true)
    setPreviewPlan(plan)
    setPreviewVariationId(variationId ?? plan.variations[0]?.id ?? null)
    setMiddlegameStatus(`Playing ${plan.title}: ${chosen.line.join(' · ')}`)
    let cursor = session
    for (const san of chosen.line) {
      const next = playSanMove(cursor, san)
      if (!next) {
        setMiddlegameStatus(`Stopped — ${san} was not legal in this line.`)
        setPlanPlaying(false)
        return
      }
      cursor = next
      setSession(cursor)
      setSelected(null)
      setLegalTargets([])
      await new Promise((resolve) => window.setTimeout(resolve, 650))
    }
    const end = currentNode(cursor)
    const coachNote = [chosen.note || plan.plain || plan.plan, plan.source ? `Coach plan: ${plan.source.title}` : `Coach plan: ${plan.title}`].filter(Boolean).join('\n')
    const annotated = {
      ...cursor,
      tree: updateNode(cursor.tree, end.id, {
        // Keep author comment intact — coach voice goes into notes.
        arrows: [...end.arrows, ...chosen.arrows.filter((arrow) => !end.arrows.some((existing) => existing.from === arrow.from && existing.to === arrow.to))],
        marks: [...end.marks, ...chosen.marks.filter((mark) => !end.marks.some((existing) => existing.square === mark.square))],
        notes: [...end.notes, { square: null, text: coachNote }],
      }),
    }
    setSession(annotated)
    setPreviewPlan(plan)
    setPlanPlaying(false)
    enterMode('explorer')
    setMiddlegameStatus(`Entered “${plan.title}”. Use the variation tabs to compare lines, or return to the main line.`)
  }

  function clearMoveFeedback() {
    setMoveFeedback(null)
    setWrongSquares([])
    setHintSquare(null)
  }

  function authorHintFor(expected: { comment?: string; san?: string | null } | null) {
    const fromNode = (expected?.comment || '').replace(/\s+/g, ' ').trim()
    if (fromNode) return fromNode
    const fromLesson = (lesson?.takeaway || lesson?.copy || '').replace(/\s+/g, ' ').trim()
    if (fromLesson) return fromLesson.slice(0, 220)
    if (expected?.san) return `Look for ${expected.san} — that is the move the chapter is teaching.`
    return 'Ask what the imbalance wants — then try again.'
  }

  /** Study practice: any legal try is allowed; only the chapter move advances. */
  function tryStudyMove(from: Square, to: Square) {
    const current = currentNode(session)
    const probe = new Chess(current.fen)
    let played: ReturnType<Chess['move']> | null = null
    try {
      played = probe.move({ from, to, promotion: 'q' })
    } catch {
      played = null
    }
    if (!played) {
      setWrongSquares([from, to])
      setMoveFeedback({
        kind: 'illegal',
        title: 'That move is not legal',
        detail: 'Pick a highlighted square — or step with Next if you just want to read.',
      })
      if (soundOn) playStepSound()
      window.setTimeout(() => setWrongSquares([]), 700)
      return
    }

    const expected = mainlineChild(session.tree, current.id)
      ?? (current.childIds[0] ? session.tree.nodes[current.childIds[0]] : null)
    const matchingChild = current.childIds
      .map((id) => session.tree.nodes[id])
      .find((child) => child?.san === played!.san)

    if (!expected) {
      setMoveFeedback({
        kind: 'good',
        title: 'End of the line',
        detail: 'This chapter’s main moves are done — mark it studied or pick the next chapter.',
      })
      return
    }

    if (matchingChild && matchingChild.san === expected.san) {
      const next = playUserMove(session, from, to)
      if (!next) return
      clearMoveFeedback()
      setSelected(null)
      setLegalTargets([])
      setSession(next)
      setMoveFeedback({
        kind: 'good',
        title: `Nice — ${played.san}`,
        detail: expected.comment?.trim() || 'That is the chapter move. Keep going.',
      })
      setCheer(STUDY_CHEERS[next.index % STUDY_CHEERS.length]!)
      if (soundOn) playCheerSound()
      if (voiceOn) speakStudyNote({ text: expected.comment?.trim() || `Nice. ${played.san}.`, force: true })
      void remember(next)
      afterStepForward(next.index)
      window.setTimeout(() => setMoveFeedback(null), 1800)
      return
    }

    if (matchingChild) {
      // Side variation that exists in the tree — allow explore.
      const next = playUserMove(session, from, to)
      if (!next) return
      clearMoveFeedback()
      applyPlayed(next)
      return
    }

    // Legal but not the taught move — snap back, teach.
    setWrongSquares([from, to])
    setHintSquare(expected?.from ?? expected?.to ?? null)
    setSelected(null)
    setLegalTargets([])
    setMoveFeedback({
      kind: 'wrong',
      title: `${played.san} is legal — but not this chapter’s move`,
      detail: authorHintFor(expected),
    })
    if (soundOn) playStepSound()
    if (voiceOn) speakStudyNote({ text: authorHintFor(expected), force: true })
    window.setTimeout(() => setWrongSquares([]), 900)
  }

  function startBookPuzzle(nextPuzzle: BookPuzzle) {
    // Keep the solution off the board until the user finds it — grade against bookPuzzle.solution.
    const linkedLessonId = nextPuzzle.sourceLessonId
      || primaryLessonIdForTitle(lessons, nextPuzzle.chapterTitle)
      || savedId
      || lessonId
      || null
    const linked = {
      ...nextPuzzle,
      sourceLessonId: linkedLessonId,
      sourceGame: nextPuzzle.sourceGame || nextPuzzle.chapterTitle,
    }
    let tree = createTree(linked.chapterTitle, linked.chapterSubtitle, linked.fen)
    tree = updateNode(tree, tree.rootId, {
      comment: `${linked.prompt}\n\n${linked.hints[0]}`.slice(0, 1400),
    })
    setBookPuzzle(linked)
    setPuzzle(linked)
    setPuzzleHintLevel(0)
    setTrainingSolved(false)
    setTrainingFeedback('')
    setTrainingRelatedMaterials(lessonLinksForTitle(lessons, linked.chapterTitle))
    setTrainingSource(linked.chapterTitle)
    setTrainingSourceLessonId(linkedLessonId)
    setTrainingPlanWhy(linked.planWhy || linked.hints[1] || '')
    setPuzzleMissCount(0)
    setMoveFeedback(null)
    setWrongSquares([])
    setHintSquare(null)
    setCelebrate(false)
    setQuizReward(null)
    setSampleGameLabel(null)
    repertoireSessionRef.current = null
    setSession(createSession(tree))
    setFlipped(linked.sideToMove === 'b')
    // Chapter puzzles are curriculum — allow them even in class mode.
    enterMode('training', { allowInClass: true })
    setMode('training')
    setTool('move')
    setToolsOpen(false)
    setCoachOpen(false)
    setShelfBrowse(false)
    setRailOpen(false)
    focusBoard()
    setCheer(linked.sideToMove === 'w' ? 'White to move — find the chapter idea.' : 'Black to move — find the chapter idea.')
    void fetch('/api/puzzles', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        intent: 'book-progress',
        lessonId: linkedLessonId || undefined,
        bookPuzzle: {
          id: linked.id,
          fen: linked.fen,
          solution: linked.solution,
          prompt: linked.prompt,
          opening: linked.opening,
          sourceGame: linked.chapterTitle,
          sourceLessonId: linkedLessonId,
          planWhy: linked.planWhy || linked.hints[1],
        },
      }),
    }).catch(() => undefined)
  }

  function resetBookPuzzleBoard() {
    if (!bookPuzzle) return
    startBookPuzzle(bookPuzzle)
  }

  function handleBoardMove(from: Square, to: Square) {
    // Book puzzles grade locally even if mode briefly differs (e.g. class-mode remaps).
    if (bookPuzzle && !trainingSolved) {
      const probeGame = new Chess(node.fen)
      let playedSan: string | null = null
      try {
        playedSan = probeGame.move({ from, to, promotion: 'q' })?.san ?? null
      } catch {
        playedSan = null
      }
      if (!playedSan) return
      const grade = gradeBookPuzzle(bookPuzzle, playedSan)
      if (grade.result === 'correct') {
        const next = playUserMove(session, from, to) || playSanMove(session, playedSan)
        if (next) setSession(next)
        setTrainingSolved(true)
        const streakInfo = bumpQuizStreak()
        setQuizStreak(streakInfo.streak)
        const rewardTitle = streakInfo.streak >= 5
          ? `On fire — ${streakInfo.streak} in a row!`
          : streakInfo.streak >= 3
            ? `Streak ×${streakInfo.streak} ★★★`
            : `Nailed it — ${playedSan}`
        const rewardDetail = bookPuzzle.hints[2] || bookPuzzle.planWhy || grade.feedback
        setTrainingFeedback(grade.feedback)
        setTrainingRewardLine(rewardTitle)
        setQuizReward({ title: rewardTitle, detail: rewardDetail, stars: Math.min(5, streakInfo.streak) })
        setMoveFeedback({ kind: 'good', title: rewardTitle, detail: rewardDetail })
        setCheer(rewardTitle)
        if (streakInfo.streak >= 3) setCelebrate(true)
        if (soundOn) playStreakSound(streakInfo.streak >= 5 ? 3 : streakInfo.streak >= 3 ? 2 : 1)
        markPuzzleSolved(bookPuzzle.id)
        markChapterPuzzleSolved(bookPuzzle.id)
        setPuzzleMissCount(0)
        window.setTimeout(() => setQuizReward(null), 3200)
        void fetch('/api/puzzles', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            intent: 'book-progress',
            lessonId: bookPuzzle.sourceLessonId || savedId || lessonId || undefined,
            san: playedSan,
            bookPuzzle: {
              id: bookPuzzle.id,
              fen: bookPuzzle.fen,
              solution: bookPuzzle.solution,
              prompt: bookPuzzle.prompt,
              opening: bookPuzzle.opening,
              sourceGame: bookPuzzle.chapterTitle,
              sourceLessonId: bookPuzzle.sourceLessonId,
              planWhy: bookPuzzle.planWhy || bookPuzzle.hints[1],
            },
          }),
        })
          .then((response) => response.json())
          .then((data) => {
            if (data.progress) setProgress(data.progress)
          })
          .catch(() => undefined)
      } else {
        setWrongSquares([from, to])
        if (bookPuzzle.hintSquare) setHintSquare(bookPuzzle.hintSquare as Square)
        const freeTip = grade.tip || bookPuzzle.planWhy || bookPuzzle.hints[Math.min(puzzleHintLevel, 2)] || bookPuzzle.hints[0]
        const nextMisses = puzzleMissCount + 1
        setPuzzleMissCount(nextMisses)
        const warn = nextMisses >= 3
          ? `Warning: ${nextMisses} misses — replay the board section or take the tip.`
          : nextMisses >= 2
            ? `Careful — ${nextMisses} misses. Tip unlocked; stay with the chapter idea.`
            : `Try again — free tip unlocked.`
        const detail = `${warn} ${freeTip}`
        setTrainingFeedback(detail)
        setTrainingPlanWhy(freeTip)
        setPuzzleHintLevel((level) => Math.max(level, 1))
        resetQuizStreak()
        setQuizStreak(0)
        setMoveFeedback({
          kind: 'wrong',
          title: nextMisses >= 3 ? 'Warning' : 'Try again',
          detail,
        })
        setCheer(warn)
        if (soundOn) playTryAgainSound()
        window.setTimeout(() => setWrongSquares([]), 800)
      }
      setSelected(null)
      setLegalTargets([])
      return
    }
    if (mode === 'training') {
      const next = playUserMove(session, from, to)
      if (next) applyPlayed(next)
      return
    }
    // Book / study / explore: practice against the author line.
    if (mode === 'book' || mode === 'learn' || mode === 'explorer' || liveClassMode) {
      tryStudyMove(from, to)
      return
    }
    const next = playUserMove(session, from, to)
    if (next) applyPlayed(next)
  }

  function applyPlayed(next: Session) {
    const played = currentNode(next)
    void remember(next)
    if (mode === 'training' && puzzle && !trainingSolved && played.san) {
      void fetch('/api/puzzles', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ fen: node.fen, san: played.san, puzzleId: puzzle.id, lessonId: savedId || lessonId }),
      }).then((response) => response.json()).then((data) => {
        if (data.result === 'correct') {
          setTrainingSolved(true)
          const streakInfo = bumpQuizStreak()
          setQuizStreak(streakInfo.streak)
          const rewardTitle = data.rewardLine
            || trainingRewardLine
            || (streakInfo.streak >= 3 ? `Streak ×${streakInfo.streak} ★★★` : `Correct — ${played.san}`)
          setTrainingFeedback(data.feedback || rewardTitle)
          setQuizReward({ title: rewardTitle, detail: data.planWhy || data.feedback || 'Practical move found.', stars: Math.min(5, streakInfo.streak) })
          setCheer(rewardTitle)
          if (streakInfo.streak >= 3) setCelebrate(true)
          if (soundOn) playStreakSound(streakInfo.streak >= 5 ? 3 : streakInfo.streak >= 3 ? 2 : 1)
          if (data.progress) setProgress(data.progress)
          window.setTimeout(() => setQuizReward(null), 3200)
        } else if (data.result === 'incorrect') {
          const tip = data.planWhy || data.tip || data.feedback || 'Look for the practical improving move.'
          const detail = `Try again. Free tip: ${tip}`
          setTrainingFeedback(detail)
          setTrainingPlanWhy(tip)
          resetQuizStreak()
          setQuizStreak(0)
          setTrainingSource(data.sourceGame || '')
          setTrainingSourceLessonId(typeof data.sourceLessonId === 'string' && data.sourceLessonId ? data.sourceLessonId : null)
          setMoveFeedback({ kind: 'wrong', title: 'Try again', detail })
          setCheer('Try again — free opening tip unlocked')
          if (soundOn) playTryAgainSound()
          if (data.phase === 'middlegame' || data.phase === 'endgame') setTrainingPhase(data.phase)
          if (typeof data.opening === 'string' && data.opening) setTrainingOpening(data.opening)
          if (data.progress) setProgress(data.progress)
        } else if (data.error) setTrainingFeedback(data.error)
      }).catch(() => setTrainingFeedback('The exercise could not be checked.'))
    }
  }

  function clickSquare(square: Square) {
    if (tool === 'arrow') {
      if (!arrowDraft) setArrowDraft(square)
      else if (arrowDraft === square) setArrowDraft(null)
      else {
        void remember(addArrow(session, arrowDraft, square, annotationColor), { persist: true })
        setArrowDraft(null)
      }
      return
    }
    if (tool === 'mark') {
      void remember(toggleMark(session, square, annotationColor, annotationSymbol), { persist: true })
      return
    }
    if (tool === 'comment') {
      setCommentSquare(square)
      return
    }
    if (selected && legalTargets.includes(square)) {
      handleBoardMove(selected, square)
      return
    }
    const [rank, file] = [8 - Number(square[1]), 'abcdefgh'.indexOf(square[0])]
    const piece = board[rank]?.[file]
    if (piece && piece.color === game.turn()) {
      setSelected(square)
      setLegalTargets(game.moves({ square, verbose: true }).map((move) => move.to as Square))
      return
    }
    setSelected(null)
    setLegalTargets([])
  }

  const candidates = useMemo(() => game.moves({ verbose: true }).sort((a, b) => {
    const weight = (move: typeof a) => {
      let score = (move.captured ? pieceValues[move.captured] * 2 : 0)
        + (['d4', 'e4', 'd5', 'e5', 'c4', 'c5'].includes(move.to) ? 2 : 0)
        + (move.piece === 'n' || move.piece === 'b' ? 1 : 0)
      if (/^(a3|a4|a5|a6|h3|h4|h5|h6)$/.test(move.san)) score -= 8
      return score
    }
    return weight(b) - weight(a)
  }), [game])

  const ply = session.index
  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
  // Board slides call setFen() and reset the tree to a single node (ply 0) on a mid-line
  // position — gating on ply alone hid SAME POSITION. Show whenever we're past start.
  const positionPastStart = ply >= 1 || node.fen !== START_FEN
  // Masters panel for every opening study — peeks one ply ahead at the start so the list isn’t empty.
  const showSamePosition = isOpeningTopic && !bookPuzzle
  const chapterRelatedGames = useMemo(
    () => (isOpeningTopic ? sampleGamesForTopic(lessons, activeTopicId) : []),
    [isOpeningTopic, lessons, activeTopicId],
  )
  function goToLesson(id: string) {
    startTransition(() => {
      setRailOpen(false)
      setCoachOpen(false)
      setShelfBrowse(false)
      router.push(`/study/${id}`)
    })
  }
  const previewLine = previewPlan ? activePlanLine(previewPlan, previewVariationId) : null
  const boardArrows = previewLine ? [...node.arrows, ...previewLine.arrows] : node.arrows
  const boardMarks = previewLine ? [...node.marks, ...previewLine.marks] : node.marks
  const nextNode = mainlineChild(session.tree, node.id)
    ?? (node.childIds[0] ? session.tree.nodes[node.childIds[0]] : null)
  const canStepForward = Boolean(nextNode) || ply < session.path.length - 1
  const reader = studyReaderPayload({
    session,
    lessonCopy: lesson?.copy,
    lessonTakeaway: lesson?.takeaway,
    ply,
    previousSan: previous?.san,
    previewText: previewPlan ? planPlainWords(previewPlan, previewVariationId) : null,
  })
  const readerNote = reader.body

  // Stepping / toggle handlers speak inside the user gesture. Avoid a second
  // delayed speak here — it races cancel() and gets blocked outside gestures.
  const slidesComplete = Boolean(
    curriculum
    && isChapterSlidesComplete({
      curriculum,
      slideIndex,
      unlockedBoardIds,
      visitedPuzzleIds,
      puzzleModuleComplete,
    }),
  )
  const continueLabel = curriculum
    ? (slidesComplete
      ? 'Chapter clear! ★'
      : currentSlide?.kind === 'board' && currentSlide.requireBoardComplete && !boardModuleComplete && canStepForward
        ? (nextNode?.san ? `Next: ${nextNode.san}` : 'Next move')
        : 'Next slide')
    : !canStepForward
      ? 'You finished! ★'
      : nextNode?.san
        ? `Next: ${nextNode.san}`
        : 'Next move'
  const mainlineTotal = Math.max(1, Object.values(session.tree.nodes).filter((item) => item.isMainline && item.san).length)
  const starsEarned = Math.min(mainlineTotal, Math.max(0, ply))
  const classPlaylist = useMemo(() => {
    if (!lesson) return [] as LessonSummary[]
    const kind = chapterKindForLesson(lesson)
    if (kind === 'model-game') return lessonsForKind(lessons, 'model-game')
    if (kind === 'imported-game') return lessonsForKind(lessons, 'imported-game')
    const bookId = bookIdForLesson(lesson)
    if (bookId === 'mco') return mcoChaptersForTopic(lessons, topicIdForLesson(lesson))
    if (bookId === 'reassess') return lessonsForBook(lessons, 'reassess')
    if (bookId === 'tournament') return lessonsForBook(lessons, 'tournament')
    return []
  }, [lesson, lessons])
  const nextChapter = useMemo(() => {
    const index = classPlaylist.findIndex((item) => item.id === (savedId || lessonId))
    if (index < 0) return null
    return classPlaylist[index + 1] ?? null
  }, [classPlaylist, savedId, lessonId])
  // Defer prefs that differ from SSR defaults until after hydration.
  const liveClassMode = prefsReady && classMode
  const liveDarkMode = prefsReady && darkMode
  return (
    <main className={`chess-app kid-study study-simple${liveClassMode ? ' class-mode' : ''}${toolsOpen ? ' tools-open' : ' tools-closed'}${liveDarkMode ? ' dark-mode' : ''}${mobileApp ? ' app-mode' : ''}${coachOpen && toolsOpen ? ' coach-open' : ' coach-collapsed'}${shelfBrowse ? ' shelf-browse' : ' shelf-study'}${railOpen && shelfBrowse ? ' library-open' : ''}${celebrate ? ' celebrating' : ''}${curriculum ? ' has-slides' : ''}${curriculum && !boardUnlocked ? ' slides-prose' : ''}${curriculum && boardUnlocked ? ' slides-board' : ''}${puzzleDeskOpen ? ' puzzle-active' : ''}`}>
      <header className="topbar">
        <Link className="brand" href="/" aria-label="Atelier Chess home"><span className="brand-mark">♞</span><span>atelier<span className="brand-dot">.</span></span></Link>
        <nav className="main-nav" aria-label="Chess learning modes">
          <button
            type="button"
            className={!toolsOpen || mode === 'book' || mode === 'learn' ? 'nav-active' : ''}
            onClick={() => { setToolsOpen(false); setCoachOpen(false); enterMode('book') }}
            aria-current={!toolsOpen ? 'page' : undefined}
          >
            <BookOpen />Study
          </button>
          {!liveClassMode ? (
            <button
              type="button"
              className={toolsOpen ? 'nav-active' : ''}
              onClick={() => {
                setToolsOpen(true)
                setCoachOpen(true)
                if (mode === 'book' || mode === 'learn') enterMode('explorer')
              }}
              aria-pressed={toolsOpen}
            >
              <Sparkles />Tools
            </button>
          ) : null}
        </nav>
        <div className="top-actions">
          <button
            type="button"
            className="topbar-chip"
            onClick={() => { setShelfBrowse(true); setRailOpen(true); setCoachOpen(false); setToolsOpen(false) }}
            title="Open library"
          >
            <BookOpen />
            <span>Library</span>
          </button>
          <button
            type="button"
            className={`topbar-chip class-mode-toggle${liveClassMode ? ' active' : ''}`}
            onClick={() => setClassMode((current) => !current)}
            aria-pressed={liveClassMode}
            title={liveClassMode ? 'Exit class mode' : 'Guided class mode — Continue + Story only'}
          >
            <GraduationCap />
            <span>Class</span>
          </button>
          <button
            className="icon-button"
            type="button"
            onClick={() => setSoundOn((current) => !current)}
            aria-pressed={soundOn}
            aria-label={soundOn ? 'Mute study sounds' : 'Turn study sounds on'}
            title={soundOn ? 'Mute sounds' : 'Sounds on'}
          >
            {soundOn ? <Volume2 /> : <VolumeX />}
          </button>
          <button
            className={`icon-button${voiceOn ? ' tool-active' : ''}`}
            type="button"
            onClick={() => {
              if (voiceOn) {
                setVoiceOn(false)
                stopStudyVoice()
                setCheer('Voice off')
                return
              }
              setVoiceOn(true)
              prepareStudyVoices()
              if (soundOn) playCheerSound()
              // Speak inside the click — must stay sync with the gesture (no await first).
              speakStudyNote({
                text: readerNote || 'Voice on. Press Next and I will read each note.',
                force: true,
              })
              const voiceCount = typeof window !== 'undefined' ? window.speechSynthesis?.getVoices()?.length ?? 0 : 0
              setCheer(voiceCount === 0
                ? 'Voice on — if you hear nothing, open in Chrome/Firefox (or accept Groq Orpheus terms)'
                : 'Voice on — listening…')
            }}
            aria-pressed={voiceOn}
            aria-label={voiceOn ? 'Turn AI voice off' : 'Read notes with AI voice'}
            title={voiceOn ? 'AI voice on — reading the story' : 'AI voice — hear the author notes'}
          >
            <AudioLines />
          </button>
          <button
            className={`topbar-chip app-mode-toggle${mobileApp ? ' active' : ''}`}
            type="button"
            onClick={() => {
              // Auto follows the device. Chip only overrides when you need a preview.
              setLayoutMode((current) => {
                if (current === 'auto') return mobileApp ? 'force-desk' : 'force-phone'
                if (current === 'force-desk') return compactViewport ? 'auto' : 'force-phone'
                return compactViewport ? 'force-desk' : 'auto'
              })
            }}
            aria-pressed={mobileApp}
            title={
              layoutMode === 'auto'
                ? (mobileApp ? 'Auto phone layout (tap for desktop)' : 'Auto desktop layout (tap for phone preview)')
                : layoutMode === 'force-phone'
                  ? 'Forced phone layout (tap to change)'
                  : 'Forced desktop layout (tap to change)'
            }
          >
            {mobileApp ? <Monitor /> : <Smartphone />}
            <span>{layoutMode === 'auto' ? 'Auto' : (mobileApp ? 'Phone' : 'Desk')}</span>
          </button>
          <button className="icon-button theme-toggle" type="button" onClick={() => setDarkMode((current) => !current)} aria-label="Toggle color theme">{darkMode ? <Sun /> : <Moon />}</button>
          <div className="profile-button" aria-label={isGuest ? 'Guest session' : player?.name}>
            <span className="avatar">{(player?.name ?? 'G').slice(0, 1).toUpperCase()}</span>
            <span>{isGuest ? 'Guest' : player?.name}</span>
          </div>
        </div>
      </header>
      {railOpen && shelfBrowse ? (
        <button
          type="button"
          className="library-backdrop"
          aria-label="Close library"
          onClick={() => { setRailOpen(false); setShelfBrowse(false); setToolsOpen(false); setCoachOpen(false) }}
        />
      ) : null}
      {toolsOpen && !liveClassMode && !(railOpen && shelfBrowse) ? (
        <button
          type="button"
          className="tools-backdrop"
          aria-label="Close tools"
          onClick={() => {
            setToolsOpen(false)
            setCoachOpen(false)
            if (mode !== 'training' || !puzzle) enterMode('book')
          }}
        />
      ) : null}
      <div className="workspace">
        <ProgressRail
          open={railOpen}
          browsing={shelfBrowse}
          onBrowseChange={setShelfBrowse}
          onClose={() => { setRailOpen(false); setShelfBrowse(false); setToolsOpen(false) }}
          progress={progress}
          lessons={lessons}
          selectedId={lessonId}
          onSelectLesson={goToLesson}
          onCompleteLesson={() => { void recordChessProgress({ type: 'lessonComplete', lessonId: savedId || lessonId }).then(setProgress).catch(() => setProgressNotice('Progress could not be saved just now.')) }}
          lessonCompleted={progress.completedLessonIds.includes(savedId || lessonId)}
          studyMeta={studyMeta}
          lichessUsername={lichessUsername}
          onSyncLichess={() => { void syncLichessNow() }}
          lichessSyncing={lichessSyncing}
          lichessMessage={lichessMessage}
          lesson={lesson}
          onStartBookPuzzle={startBookPuzzle}
          activePuzzleId={bookPuzzle?.id ?? null}
        />
        <section className="lesson-area" aria-label="Chess study workspace">
          <div className="lesson-heading compact-heading">
            <div>
              <div className="eyebrow">
                {bookPuzzle
                  ? (bookPuzzle.source === 'mco' ? 'MCO PUZZLE' : 'REASSESS PUZZLE')
                  : sampleGameLabel ? 'RELATED GAME' : lesson ? studyEyebrowForLesson(lesson) : 'STUDY'}
                <span className="eyebrow-separator">/</span>
                {bookPuzzle
                  ? bookPuzzle.theme
                  : sampleGameLabel
                  ? sampleGameLabel
                  : isOpeningTopic
                    ? chapterLabel(lesson!, activeTopicId)
                    : chapterKind === 'model-game'
                      ? 'Model game'
                      : chapterKind === 'imported-game'
                        ? 'Import'
                        : (lesson?.subtitle || 'Chapter')}
              </div>
              <h2>{bookPuzzle ? bookPuzzle.prompt : sampleGameLabel ? sampleGameLabel : isOpeningTopic ? `${activeTopic.short}: ${chapterLabel(lesson!, activeTopicId)}` : lesson?.title}</h2>
            </div>
            <div className="heading-actions">
              {sampleGameLabel ? (
                <button type="button" className="heading-repertoire-btn" onClick={returnToRepertoire}>Back to study</button>
              ) : null}
              {liveClassMode ? (
                <span className="class-mode-badge" title="Guided class mode">Class mode</span>
              ) : (
                <button
                  type="button"
                  className={`heading-repertoire-btn panel-toggle-btn desk-only-tools${toolsOpen ? ' active' : ''}`}
                  onClick={() => {
                    setToolsOpen((open) => {
                      const next = !open
                      setCoachOpen(next)
                      if (next && (mode === 'book' || mode === 'learn')) enterMode('explorer')
                      if (!next && (mode !== 'training' || !puzzle)) enterMode('book')
                      return next
                    })
                  }}
                  aria-pressed={toolsOpen}
                  aria-controls="study-coach-panel"
                >
                  <PanelRight size={14} />
                  {toolsOpen ? 'Hide tools' : 'Tools'}
                </button>
              )}
            </div>
          </div>
          <div className={`board-layout study-split${coachOpen && toolsOpen ? '' : ' board-focus'}${curriculum && !boardUnlocked ? ' reading-focus' : ''}`}>
            <div className="board-column" ref={boardColumnRef}>
              {curriculum && !boardUnlocked ? (
                <div className="study-board-locked" role="status">
                  <span className="eyebrow">BOARD WAITING</span>
                  <strong>Read first — board unlocks on a later slide</strong>
                  <p>
                    Slide {slideIndex + 1} of {curriculum.slides.length}. Pass every reading slide and unlock every board module to finish the chapter — not when the moves run out.
                  </p>
                </div>
              ) : null}
              <div className={`study-board-stage${curriculum && !boardUnlocked ? ' is-hidden' : ''}`}>
              <div className="player-card opponent"><div className="player-avatar opponent-avatar">♟</div><div className="player-info"><strong>{topPlayer}</strong><span>{game.turn() === 'w' ? 'White' : 'Black'} to move</span></div><div className="rating-pill">STUDY</div></div>
              <ChessBoard
                board={board}
                selected={selected}
                legalTargets={legalTargets}
                lastMove={previous ? { from: previous.from!, to: previous.to! } : null}
                flipped={flipped}
                pieceTheme={pieceTheme}
                pieceStyle={pieceStyle}
                boardTheme={boardTheme}
                annotations={boardMarks}
                arrows={boardArrows}
                arrowDraft={arrowDraft ? { from: arrowDraft, color: annotationColor } : null}
                hintSquare={hintSquare}
                wrongSquares={wrongSquares}
                boardPulse={moveFeedback?.kind === 'wrong' || moveFeedback?.kind === 'illegal' ? 'wrong' : moveFeedback?.kind === 'good' ? 'good' : null}
                comment={previewPlan ? planPlainWords(previewPlan, previewVariationId).slice(0, 160) : ''}
                commentMove={previewPlan ? previewPlan.title : previous?.san}
                commentVisible={Boolean(previewPlan)}
                onDismissComment={() => { setPreviewPlan(null); setPreviewVariationId(null); setBubbleDismissed(true) }}
                onSquareClick={clickSquare}
                onMove={handleBoardMove}
                onSquareDrag={(from, to) => { if (tool === 'arrow') void remember(addArrow(session, from, to, annotationColor), { persist: true }); else if (tool === 'move') handleBoardMove(from, to) }}
                canDrag={tool === 'move' || tool === 'arrow'}
                evalCp={engineEval.whiteCp}
                evalMate={engineEval.mate}
                showEval={showEvalBar}
                evalAnalyzing={liveEval.analyzing}
                evalDepth={liveEval.depth}
              />
              {previewPlan ? (
                <aside className="plan-coach-strip" aria-live="polite">
                  <div className="plan-coach-head">
                    <span className="eyebrow">IN PLAIN WORDS</span>
                    <strong>{previewPlan.title}</strong>
                  </div>
                  <p>{planPlainWords(previewPlan, previewVariationId)}</p>
                  {previewLine?.line?.length ? (
                    <div className="playable-line plan-coach-line" aria-label="Highlighted line">
                      {previewLine.line.map((san, index) => (
                        <span key={`${san}-${index}`} className="playable-san static">{san}</span>
                      ))}
                    </div>
                  ) : null}
                  {previewPlan.source ? <span className="middlegame-source">Insight via {previewPlan.source.title}</span> : null}
                </aside>
              ) : null}
              <div className="player-card you"><div className="player-avatar you-avatar">{bottomPlayer.slice(0, 1).toUpperCase()}</div><div className="player-info"><strong>{bottomPlayer} <span className="you-tag">{isGuest ? 'STUDENT' : 'YOU'}</span></strong><span>{studyMeta?.event || 'Story time'} · {game.turn() === 'w' ? 'White' : 'Black'} to move</span></div><div className="rating-pill">{starsEarned}/{mainlineTotal} ★</div></div>

              <div className="study-stars" aria-label={`Progress ${starsEarned} of ${mainlineTotal} moves`}>
                {Array.from({ length: Math.min(mainlineTotal, 24) }, (_, index) => (
                  <span key={index} className={index < starsEarned ? 'star on' : 'star'} aria-hidden>★</span>
                ))}
              </div>

              {cheer ? <div className="study-cheer" role="status">{cheer}</div> : null}

              <div className="study-board-bar" role="toolbar" aria-label="Study board controls">
                <button
                  type="button"
                  className="study-board-btn"
                  onClick={() => {
                    setPlaying(false)
                    clearMoveFeedback()
                    setSampleGameLabel(null)
                    repertoireSessionRef.current = null
                    setSession(createSession(initialTree))
                    setTrainingSolved(false)
                    setTrainingFeedback('')
                    setCelebrate(false)
                    setSlideIndex(0)
                    setUnlockedBoardIds([])
                    setVisitedPuzzleIds([])
                    setBoardModuleComplete(false)
                    setPuzzleModuleComplete(false)
                  }}
                  title="Restart chapter"
                >
                  <RefreshCw size={15} /><span>Restart</span>
                </button>
                <button
                  type="button"
                  className={`study-board-btn${playing ? ' tool-active' : ''}`}
                  onClick={() => setPlaying((current) => !current)}
                  title={playing ? 'Pause story' : 'Play story'}
                >
                  {playing ? <Pause size={15} /> : <Play size={15} />}
                  <span>{playing ? 'Pause' : 'Play'}</span>
                </button>
                <button
                  type="button"
                  className="study-board-btn"
                  onClick={() => setFlipped((current) => !current)}
                  title="Flip board"
                >
                  <FlipVertical2 size={15} /><span>Flip</span>
                </button>
                {toolsOpen && !liveClassMode ? (
                  <button type="button" className="study-board-btn" onClick={() => setSession(toMainline(session))} title="Main line">
                    <Undo2 size={15} /><span>Main</span>
                  </button>
                ) : null}
              </div>

              {toolsOpen && !liveClassMode ? (
              <div className="board-tools-wrap">
                <div className="board-tools" role="toolbar" aria-label="Board controls">
                      <div className="tool-group">
                        <button type="button" className={tool === 'move' ? 'tool-active' : ''} onClick={() => { setTool('move'); if (mode === 'annotations') leaveNotes() }} aria-label="Move pieces"><Compass /></button>
                        <button type="button" className={tool === 'arrow' ? 'tool-active' : ''} onClick={() => { setTool('arrow'); enterMode('annotations') }} aria-label="Draw arrows"><span className="arrow-tool-icon">↗</span></button>
                        <button type="button" className={tool === 'mark' ? 'tool-active' : ''} onClick={() => { setTool('mark'); enterMode('annotations') }} aria-label="Mark squares"><span className="mark-tool-icon" /></button>
                        <button type="button" className={tool === 'comment' ? 'tool-active' : ''} onClick={() => { setTool('comment'); enterMode('annotations') }} aria-label="Add a comment"><WandSparkles /></button>
                      </div>
                      <span className="tool-spacer" />
                      <button
                        type="button"
                        className={`theme-toggle-tool${showThemes ? ' tool-active' : ''}`}
                        onClick={() => setShowThemes((current) => !current)}
                        aria-expanded={showThemes}
                        aria-controls="board-theme-panel"
                        aria-label="Board and piece themes"
                      >
                        <Settings2 />
                        <span>Themes</span>
                      </button>
                </div>
                {showThemes && (
                  <div id="board-theme-panel" className="theme-panel" role="group" aria-label="Board and piece themes">
                    <div className="theme-panel-section">
                      <strong>BOARD</strong>
                      <div className="theme-choice-row theme-choice-wrap">
                        {boardThemes.map((theme) => (
                          <button key={theme.id} type="button" className={`theme-choice${boardTheme === theme.id ? ' active' : ''}`} onClick={() => { setBoardTheme(theme.id); setShowThemes(false) }}>
                            <span className="theme-swatch"><i style={{ backgroundColor: theme.light }} /><i style={{ backgroundColor: theme.dark }} /></span>
                            {theme.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="theme-panel-section">
                      <strong>PIECE TYPE</strong>
                      <div className="theme-choice-row theme-choice-wrap piece-style-grid">
                        {pieceStyleChoices.map((style) => (
                          <button
                            key={style.id}
                            type="button"
                            className={`theme-choice piece-style-choice${pieceStyle === style.id ? ' active' : ''}`}
                            onClick={() => { setPieceStyle(style.id); setShowThemes(false) }}
                            aria-pressed={pieceStyle === style.id}
                            title={style.blurb}
                          >
                            <PieceStylePreview style={style.id} theme={pieceTheme} />
                            <span className="piece-style-label">{style.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="theme-panel-section">
                      <strong>PIECE COLORS</strong>
                      <div className="theme-choice-row theme-choice-wrap">
                        {pieceThemeChoices.map((theme) => (
                          <button key={theme.id} type="button" className={`theme-choice${pieceTheme === theme.id ? ' active' : ''}`} onClick={() => { setPieceTheme(theme.id); setShowThemes(false) }} aria-pressed={pieceTheme === theme.id}>
                            <span className="theme-swatch"><i style={{ backgroundColor: pieceThemeColors[theme.id].light }} /><i style={{ backgroundColor: pieceThemeColors[theme.id].dark }} /></span>
                            {theme.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
              ) : null}
              {toolsOpen && !liveClassMode ? <MoveTree session={session} onGoTo={(id) => setSession(goTo(session, id))} /> : null}
              </div>
            </div>

            <aside className={`study-side reader-${reader.kind}`} aria-label="Chapter reading">
              {quizReward ? (
                <div className="quiz-reward-burst" role="status" aria-live="polite">
                  <strong>{quizReward.title}</strong>
                  <span className="quiz-reward-stars" aria-hidden="true">{'★'.repeat(Math.max(1, quizReward.stars))}</span>
                  <p>{quizReward.detail}</p>
                  {quizStreak > 0 ? <small>Streak {quizStreak} · best saved on this device</small> : null}
                </div>
              ) : !trainingSolved && trainingFeedback.toLowerCase().includes('try again') && (trainingPlanWhy || bookPuzzle?.planWhy) ? (
                <div className="quiz-try-again-tip" role="status" aria-live="polite">
                  <span className="eyebrow">FREE OPENING TIP</span>
                  <p>{trainingPlanWhy || bookPuzzle?.planWhy}</p>
                  <small>Reset and try again — streak rebuilds when you nail it.</small>
                </div>
              ) : null}

              {bookPuzzle ? (
                <PuzzleSolvePanel
                  puzzle={bookPuzzle}
                  solved={trainingSolved}
                  feedback={trainingFeedback}
                  hintLevel={puzzleHintLevel}
                  missCount={puzzleMissCount}
                  chapterProgress={`${chapterSolvedPuzzleIds.length}/${requiredChapterSolves}`}
                  materialLinks={trainingRelatedMaterials.length
                    ? trainingRelatedMaterials
                    : lessonLinksForTitle(lessons, bookPuzzle.chapterTitle)}
                  saved={savedPuzzleIds.includes(bookPuzzle.id)}
                  onToggleSave={() => setSavedPuzzleIds(togglePuzzleSaved(bookPuzzle.id))}
                  onHint={() => {
                    setPuzzleHintLevel((level) => Math.min(level + 1, bookPuzzle.hints.length))
                    const next = Math.min(puzzleHintLevel + 1, bookPuzzle.hints.length)
                    const text = bookPuzzle.hints[next - 1]
                    if (text) {
                      setCheer(`Hint ${next}: ${text.slice(0, 80)}`)
                      if (voiceOn) speakStudyNote({ text, force: true })
                    }
                    if (next >= bookPuzzle.hints.length && bookPuzzle.hintSquare) {
                      setHintSquare(bookPuzzle.hintSquare as Square)
                    }
                  }}
                  onReset={() => resetBookPuzzleBoard()}
                  onReplayBoard={() => {
                    exitPuzzleDeskToChapter()
                    if (curriculum) {
                      const boardIdx = curriculum.slides.findIndex((s) => s.kind === 'board')
                      if (boardIdx >= 0) {
                        setSlideIndex(boardIdx)
                        setUnlockedBoardIds((ids) => {
                          const id = curriculum.slides[boardIdx]?.id
                          return id && !ids.includes(id) ? [...ids, id] : ids
                        })
                        setSession(createSession(initialTree))
                        setCheer('Replay the board line — then return to quizzes')
                      }
                    }
                  }}
                  onNext={() => {
                    const upcoming = nextBookPuzzle(bookPuzzle.id, bookPuzzle.chapterTitle)
                    if (upcoming) startBookPuzzle(upcoming)
                    else exitPuzzleDeskToChapter()
                  }}
                  onExit={exitPuzzleDeskToChapter}
                />
              ) : null}

              {!bookPuzzle && celebrate ? (
                <div className="study-celebrate" role="status">
                  <strong>Chapter clear!</strong>
                  <span>{nextChapter ? `Next up: ${nextChapter.title}` : 'You finished every slide and unlocked the board modules. Mark it studied or pick another chapter.'}</span>
                  <div className="study-celebrate-actions">
                    <button
                      type="button"
                      className="study-celebrate-mark"
                      onClick={() => { void recordChessProgress({ type: 'lessonComplete', lessonId: savedId || lessonId }).then(setProgress).catch(() => setProgressNotice('Progress could not be saved just now.')) }}
                    >
                      Mark studied ★
                    </button>
                    {nextChapter ? (
                      <button
                        type="button"
                        className="study-celebrate-next"
                        onClick={() => { setCelebrate(false); goToLesson(nextChapter.id) }}
                      >
                        Next chapter <ArrowRight size={16} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="study-celebrate-next"
                        onClick={() => { setShelfBrowse(true); setRailOpen(true); setCoachOpen(false) }}
                      >
                        Pick a chapter
                      </button>
                    )}
                  </div>
                </div>
              ) : null}

              {!bookPuzzle && sampleGameLabel ? (
                <section className={`study-related-games watching${mobileApp ? ' compact-merge' : ''}`} aria-label="Related master game">
                  <div className="opening-games-head">
                    <span className="eyebrow">RELATED GAME</span>
                    <button type="button" className="middlegame-refresh" onClick={returnToRepertoire}>Back to study</button>
                  </div>
                  <p className="opening-games-active">
                    Watching <strong>{sampleGameLabel}</strong> from this repertoire spot — step forward to see how they continued, then return to the book line.
                  </p>
                </section>
              ) : null}

              {!bookPuzzle && curriculum ? (
                <StudySlides
                  curriculum={curriculum}
                  slideIndex={slideIndex}
                  unlockedBoardIds={unlockedBoardIds}
                  visitedPuzzleIds={visitedPuzzleIds}
                  boardModuleComplete={boardModuleComplete}
                  puzzleModuleComplete={puzzleModuleComplete}
                  puzzleSolveProgress={`${chapterSolvedPuzzleIds.length}/${requiredChapterSolves}`}
                  canStepBoard={canStepForward}
                  nextBoardSan={nextNode?.san || null}
                  moveNote={boardUnlocked ? readerNote : null}
                  moveEyebrow={boardUnlocked ? reader.eyebrow : null}
                  celebrate={celebrate || slidesComplete}
                  voiceOn={voiceOn}
                  chapterProgressLabel={`${Math.max(1, classPlaylist.findIndex((item) => item.id === (savedId || lessonId)) + 1)} / ${Math.max(1, classPlaylist.length)}`}
                  canPrevChapter={Boolean(classPlaylist.length && classPlaylist[0]?.id !== (savedId || lessonId))}
                  canNextChapter={Boolean(nextChapter)}
                  studied={progress.completedLessonIds.includes(savedId || lessonId)}
                  onBack={stepBack}
                  onNext={() => { clearMoveFeedback(); stepForward() }}
                  onContinueReading={continueReadingFromBoard}
                  onContinuePuzzles={continueReadingFromPuzzle}
                  onOpenPuzzles={openChapterPuzzles}
                  onListen={(text) => {
                    setVoiceOn(true)
                    prepareStudyVoices()
                    if (soundOn) playCheerSound()
                    speakStudyNote({ text, force: true })
                    setCheer(boardUnlocked ? 'Reading the author note…' : 'Reading this slide…')
                  }}
                  onPrevChapter={() => {
                    const index = classPlaylist.findIndex((item) => item.id === (savedId || lessonId))
                    const prev = index > 0 ? classPlaylist[index - 1] : null
                        if (prev) goToLesson(prev.id)
                  }}
                  onNextChapter={() => nextChapter && goToLesson(nextChapter.id)}
                  onMarkStudied={() => { void recordChessProgress({ type: 'lessonComplete', lessonId: savedId || lessonId }).then(setProgress).catch(() => setProgressNotice('Progress could not be saved just now.')) }}
                />
              ) : null}

              {!bookPuzzle && !curriculum && reader.chapterIntro ? (
                <section className={`study-chapter-intro${ply <= 0 ? ' intro-focus' : ''}`} aria-label="Chapter introduction">
                  <span className="eyebrow">CHAPTER INTRO</span>
                  <p>{reader.chapterIntro}</p>
                  {reader.chapterTakeaway ? (
                    <blockquote className="study-reader-takeaway"><span>BIG IDEA</span>{reader.chapterTakeaway}</blockquote>
                  ) : null}
                </section>
              ) : null}

              {/* Chapter model games for this opening — always available while studying the repertoire. */}
              {!sampleGameLabel && isOpeningTopic && !bookPuzzle && chapterRelatedGames.length > 0 ? (
                <section className={`study-related-games${mobileApp ? ' compact-merge' : ''}`} aria-label="Chapter related games">
                  <div className="opening-games-head">
                    <span className="eyebrow">CHAPTER GAMES</span>
                    <small className="opening-games-count">{chapterRelatedGames.length}</small>
                  </div>
                  <p className="opening-games-empty">Illustrative games for this opening — open one, then return from Library.</p>
                  <ul className={`opening-games-list${mobileApp ? ' chip-row' : ''}`}>
                    {chapterRelatedGames.slice(0, mobileApp ? 3 : 5).map((game) => (
                      <li key={game.id}>
                        <button
                          type="button"
                          onClick={() => goToLesson(game.id)}
                        >
                          <strong>{chapterLabel(game, 'games')}</strong>
                          <small>{game.takeaway?.slice(0, 48) || game.subtitle || 'model game'}</small>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {/* Masters for this exact FEN — do not gate on ply; board slides reset ply to 0. */}
              {!sampleGameLabel && showSamePosition ? (
                <section className={`study-related-games${mobileApp ? ' compact-merge' : ''}`} aria-label="Related master games">
                  <div className="opening-games-head">
                    <span className="eyebrow">SAME POSITION</span>
                    <small className="opening-games-count">{masterGames.length ? `${Math.min(masterGames.length, mobileApp ? 3 : 5)} games` : '…'}</small>
                  </div>
                  {masterGames.length > 0 ? (
                    <>
                      <p className="opening-games-empty">
                        {mobileApp
                          ? 'Tap a master game to merge it onto this spot — Back to study returns to your line.'
                          : 'See how this line was played — open a game from here, then return to the study.'}
                      </p>
                      <ul className={`opening-games-list${mobileApp ? ' chip-row' : ''}`}>
                        {masterGames.slice(0, mobileApp ? 3 : 5).map((game, index) => {
                          const shortWhite = game.white.split(',')[0] || game.white
                          const shortBlack = game.black.split(',')[0] || game.black
                          const label = mobileApp
                            ? `${shortWhite}–${shortBlack}${game.year ? ` ’${String(game.year).slice(-2)}` : ''}`
                            : `${game.white} vs ${game.black}${game.year ? ` (${game.year})` : ''}`
                          return (
                            <li key={game.id || `${game.white}-${game.black}-${index}`}>
                              <button
                                type="button"
                                onClick={() => { void enterSampleGame(game) }}
                                disabled={!game.id && !game.san}
                              >
                                <strong>{label}</strong>
                                <small>{game.san ? `${game.san}` : game.winner ? `${game.winner} won` : 'open'}</small>
                              </button>
                            </li>
                          )
                        })}
                      </ul>
                    </>
                  ) : (
                    <p className="opening-games-empty">
                      {researchText.includes('could not') || researchText.includes('No master games')
                        ? 'No related games for this exact spot yet.'
                        : 'Looking up master games for this spot…'}
                    </p>
                  )}
                </section>
              ) : null}

              {!bookPuzzle && boardUnlocked && moveFeedback ? (
                <div className={`study-move-feedback feedback-${moveFeedback.kind}`} role="status">
                  <strong>{moveFeedback.title}</strong>
                  <p>{moveFeedback.detail}</p>
                  {moveFeedback.kind === 'wrong' && nextNode?.san ? (
                    <button
                      type="button"
                      className="study-hint-btn"
                      onClick={() => {
                        setHintSquare(nextNode.from ?? nextNode.to ?? null)
                        setCheer(`Hint: think about ${nextNode.san}`)
                      }}
                    >
                      Show tip square
                    </button>
                  ) : null}
                </div>
              ) : !bookPuzzle && boardUnlocked && !curriculum ? (
                <p className="study-try-hint">Try the next move on the board — or use Next to follow the story.</p>
              ) : bookPuzzle && moveFeedback ? (
                <div className={`study-move-feedback feedback-${moveFeedback.kind}`} role="status">
                  <strong>{moveFeedback.title}</strong>
                  <p>{moveFeedback.detail}</p>
                </div>
              ) : bookPuzzle ? (
                <p className="study-try-hint">Find the best move on the board — hints come from the chapter.</p>
              ) : null}

              {!bookPuzzle && !curriculum ? (
              <div className={`study-reader reader-${reader.kind}`} aria-live="polite">
                <div className="study-reader-copy">
                  <span className="eyebrow">{reader.eyebrow}</span>
                  <p>{readerNote}</p>
                  {reader.takeaway ? (
                    <blockquote className="study-reader-takeaway"><span>BIG IDEA</span>{reader.takeaway}</blockquote>
                  ) : null}
                  <small className="study-reader-hint">Read · try a move · Listen · Next</small>
                </div>
                <div className="study-reader-actions">
                  <button type="button" className="study-reader-back" onClick={stepBack} disabled={ply === 0} aria-label="Previous move">
                    <ArrowLeft /><span>Back</span>
                  </button>
                  <button
                    type="button"
                    className={`study-reader-listen${voiceOn ? ' tool-active' : ''}`}
                    onClick={() => {
                      setVoiceOn(true)
                      prepareStudyVoices()
                      if (soundOn) playCheerSound()
                      const spoken = ply <= 0 && reader.chapterIntro
                        ? [reader.chapterIntro, reader.chapterTakeaway, readerNote !== reader.chapterIntro ? readerNote : '']
                            .filter(Boolean)
                            .join('. ')
                        : readerNote
                      speakStudyNote({ text: spoken, force: true })
                      setCheer(ply <= 0 && reader.chapterIntro ? 'Reading the chapter intro…' : 'Reading this note…')
                    }}
                    aria-label="Listen to this note"
                    title="Listen to this note"
                  >
                    <AudioLines /><span>Listen</span>
                  </button>
                  <button
                    type="button"
                    className="study-reader-continue"
                    onClick={() => { clearMoveFeedback(); stepForward() }}
                    disabled={!canStepForward && !celebrate}
                  >
                    <span>{continueLabel}</span>
                    {canStepForward ? <ArrowRight /> : null}
                  </button>
                </div>
                <div className="study-track-bar">
                  <div className="track-nav">
                    <button
                      type="button"
                      disabled={!classPlaylist.length || classPlaylist[0]?.id === (savedId || lessonId)}
                      onClick={() => {
                        const index = classPlaylist.findIndex((item) => item.id === (savedId || lessonId))
                        const prev = index > 0 ? classPlaylist[index - 1] : null
                        if (prev) goToLesson(prev.id)
                      }}
                    >
                      ← Chapter
                    </button>
                    <span className="track-label">
                      {Math.max(1, classPlaylist.findIndex((item) => item.id === (savedId || lessonId)) + 1)}
                      {' / '}
                      {Math.max(1, classPlaylist.length)}
                    </span>
                    <button
                      type="button"
                      disabled={!nextChapter}
                      onClick={() => nextChapter && goToLesson(nextChapter.id)}
                    >
                      Chapter →
                    </button>
                  </div>
                  <button
                    type="button"
                    className={progress.completedLessonIds.includes(savedId || lessonId) ? 'study-complete done' : ''}
                    onClick={() => { void recordChessProgress({ type: 'lessonComplete', lessonId: savedId || lessonId }).then(setProgress).catch(() => setProgressNotice('Progress could not be saved just now.')) }}
                  >
                    {progress.completedLessonIds.includes(savedId || lessonId) ? 'Studied ★' : 'Mark studied'}
                  </button>
                </div>
              </div>
              ) : null}
            </aside>

            {toolsOpen && !liveClassMode ? (
            <ModePanel
              mode={mode}
              returnMode={returnMode}
              onModeChange={enterMode}
              onLeaveNotes={leaveNotes}
              onClose={() => {
                setToolsOpen(false)
                setCoachOpen(false)
                if (mode !== 'training' || !puzzle) enterMode('book')
              }}
              lesson={lesson}
              lessons={lessons}
              onSelectLesson={goToLesson}
              candidates={candidates}
              onExploreMove={(move) => {
                focusBoard()
                enterMode('explorer')
                const next = playUserMove(session, move.from as Square, move.to as Square)
                if (next) applyPlayed(next)
              }}
              onExploreSan={(san) => {
                focusBoard()
                enterMode('explorer')
                const next = playSanMove(session, san)
                if (next) applyPlayed(next)
              }}
              onExploreBack={() => {
                focusBoard()
                setPlaying(false)
                setSession(back(session))
              }}
              onExploreForward={() => {
                focusBoard()
                setSession(forward(session))
              }}
              onExploreMainline={() => {
                focusBoard()
                setSession(toMainline(session))
              }}
              canExploreBack={ply > 0}
              canExploreForward={Boolean(node.childIds.length) || ply < session.path.length - 1}
              variations={variationsAt(session)}
              onVariation={(id) => {
                focusBoard()
                setSession(goTo(session, id))
              }}
              trainingSolved={trainingSolved}
              trainingFeedback={trainingFeedback}
              trainingSource={trainingSource}
              trainingSourceLessonId={trainingSourceLessonId}
              trainingPlanWhy={trainingPlanWhy}
              trainingRelatedMaterials={trainingRelatedMaterials}
              generatingPuzzle={generatingPuzzle}
              studyLessonTitle={lesson?.title || null}
              puzzle={puzzle}
              onResetTraining={() => { setTrainingSolved(false); setTrainingFeedback(''); const target = Object.values(initialTree.nodes).find((item) => item.fen === puzzle?.fen); setSession(target ? goTo(createSession(initialTree), target.id) : createSession(initialTree)) }}
              onGeneratePuzzle={() => {
                setExplainState('')
                setTrainingSource('')
                setTrainingSourceLessonId(null)
                setTrainingPlanWhy('')
                setTrainingRewardLine('')
                setQuizReward(null)
                setTrainingRelatedMaterials(lesson ? lessonLinksForTitle(lessons, lesson.title) : [])
                setGeneratingPuzzle(true)
                setBookPuzzle(null)
                setTrainingSolved(false)
                setTrainingFeedback('Crafting a unique quiz from your study…')
                enterMode('training')
                setToolsOpen(true)
                setCoachOpen(true)
                setShelfBrowse(false)
                setRailOpen(false)
                void fetch('/api/puzzles', {
                  method: 'POST',
                  headers: { 'content-type': 'application/json' },
                  body: JSON.stringify({
                    intent: 'unique-quiz',
                    unique: true,
                    fen: node.fen,
                    lessonId: savedId || lessonId || undefined,
                    opening: trainingOpening || activeTopic.name,
                    phase: trainingPhase,
                    lessonTitle: lesson?.title,
                    lessonCopy: lesson?.copy,
                    takeaway: lesson?.takeaway,
                  }),
                })
                  .then((response) => response.json())
                  .then((data) => {
                    const related = Array.isArray(data.relatedMaterials) ? data.relatedMaterials as { id: string; title: string; subtitle?: string }[] : []
                    if (related.length) setTrainingRelatedMaterials(related)
                    else if (lesson) setTrainingRelatedMaterials(lessonLinksForTitle(lessons, lesson.title))
                    if (data.puzzle) {
                      setPuzzle({ ...data.puzzle, origin: 'generated' })
                      setTrainingFeedback(data.message || 'Unique quiz ready — find the practical move.')
                      setTrainingSource(data.puzzle.sourceGame || '')
                      setTrainingSourceLessonId(typeof data.puzzle.sourceLessonId === 'string' && data.puzzle.sourceLessonId ? data.puzzle.sourceLessonId : (savedId || lessonId || null))
                      setTrainingPlanWhy(data.tip || data.puzzle.planWhy || data.puzzle.tip || '')
                      setTrainingRewardLine(data.rewardLine || data.puzzle.rewardLine || '')
                      if (data.puzzle.phase === 'middlegame' || data.puzzle.phase === 'endgame') setTrainingPhase(data.puzzle.phase)
                      if (typeof data.puzzle.opening === 'string' && data.puzzle.opening) setTrainingOpening(data.puzzle.opening)
                      const target = Object.values(initialTree.nodes).find((item) => item.fen.split(' ').slice(0, 4).join(' ') === String(data.puzzle.fen).split(' ').slice(0, 4).join(' '))
                      if (target) setSession(goTo(createSession(initialTree), target.id))
                      else {
                        let tree = createTree(data.puzzle.opening || 'Quiz', data.puzzle.sourceGame || '', data.puzzle.fen)
                        tree = updateNode(tree, tree.rootId, { comment: data.puzzle.prompt })
                        setSession(createSession(tree))
                      }
                      setToolsOpen(false)
                      setCoachOpen(false)
                      setShelfBrowse(false)
                      setRailOpen(false)
                      focusBoard()
                      setCheer('Unique quiz unlocked — make it count ★')
                      if (soundOn) playCheerSound()
                    }
                    else setTrainingFeedback(data.message || data.unavailable || 'No unique quiz for this spot yet.')
                  })
                  .finally(() => setGeneratingPuzzle(false))
              }}
              trainingOpenings={trainingOpenings}
              trainingOpening={trainingOpening}
              onTrainingOpening={setTrainingOpening}
              trainingPhase={trainingPhase}
              onTrainingPhase={setTrainingPhase}
              analysisText={engineText}
              researchText={researchText}
              explanation={explainState}
              engineEval={engineEval}
              evalAnalyzing={liveEval.analyzing}
              evalDepth={liveEval.depth}
              masterMoves={masterMoves}
              masterGames={showSamePosition || Boolean(sampleGameLabel) ? masterGames : []}
              studyPly={ply}
              showSamePosition={showSamePosition || Boolean(sampleGameLabel)}
              sampleGameLabel={sampleGameLabel}
              onEnterSampleGame={(game) => { void enterSampleGame(game) }}
              onReturnToRepertoire={returnToRepertoire}
              onExplain={() => {
                if (coachQuota?.blocked) {
                  setExplainState(`Hourly Groq limit reached (${coachQuota.used}/${coachQuota.limit}).`)
                  return
                }
                setExplainState('Building theory-backed plans…')
                void fetch('/api/research', {
                  method: 'POST',
                  headers: { 'content-type': 'application/json' },
                  body: JSON.stringify({
                    intent: 'middlegame',
                    fen: node.fen,
                    sans: line.map((move) => move.san),
                    opening: studyMeta?.opening,
                    event: studyMeta?.event,
                    candidates: masterMoves.map((move) => move.san).slice(0, 8),
                  }),
                })
                  .then((response) => response.json())
                  .then((data) => {
                    if (data.quota) setCoachQuota(data.quota)
                    const ideas = (data.ideas ?? []) as MiddlegamePlan[]
                    if (ideas.length) {
                      setMiddlegameItems(ideas)
                      setExplainState('')
                      setPreviewPlan(ideas[0]!)
                      setPreviewVariationId(ideas[0]!.variations[0]?.id ?? null)
                      focusBoard()
                    } else {
                      setExplainState(data.unavailable || data.error || data.explanation || 'No playable plans were returned.')
                    }
                  })
                  .catch(() => setExplainState('Plans could not be loaded just now.'))
              }}
              middlegameIdeas={middlegameIdeas}
              middlegameItems={middlegameItems}
              middlegameStatus={middlegameStatus}
              previewPlanKey={previewPlan ? planKey(previewPlan) : null}
              previewVariationId={previewVariationId}
              onPreviewPlan={(plan, variationId) => {
                if (planPlaying) return
                setPreviewPlan(plan)
                setPreviewVariationId(variationId ?? plan?.variations[0]?.id ?? null)
                if (plan) focusBoard()
              }}
              onFocusBoard={focusBoard}
              onRefreshMiddlegame={() => {
                if (coachQuota?.blocked) return
                setMiddlegameIdeas('')
                setMiddlegameItems([])
                setPreviewPlan(null)
                setPreviewVariationId(null)
                setMiddlegameTick((tick) => tick + 1)
              }}
              onPlayIdea={(plan, variationId) => {
                focusBoard()
                void playPlan(plan, variationId)
              }}
              coachQuota={coachQuota}
              annotationColor={annotationColor}
              onAnnotationColor={setAnnotationColor}
              annotationSymbol={annotationSymbol}
              onAnnotationSymbol={setAnnotationSymbol}
              commentSquare={commentSquare}
              comments={notes}
              onAddComment={(text) => { void remember(commentSquare ? addNote(session, { square: commentSquare, text }) : setComment(session, text), { persist: true }) }}
              onImportPgn={(pgn) => { try { const tree = treeFromPgn(pgn); setSession(createSession(tree)); enterMode('book'); return null } catch (error) { return error instanceof Error ? error.message : 'This PGN could not be read.' } }}
              onLoadSample={() => { goToLesson('corzo-capablanca') }}
              playing={playing}
              onTogglePlay={() => setPlaying((current) => !current)}
              studyMeta={studyMeta}
            />
            ) : null}
          </div>
          {progressNotice && <p className="progress-notice" role="status">{progressNotice}</p>}
          <div className="bottom-note"><span>{lesson ? studyEyebrowForLesson(lesson) : 'STUDY'}</span><span>{lesson?.subtitle}</span></div>
        </section>
      </div>
      <nav className={`app-bottom-actions${mobileApp || classMode ? '' : ' phone-only'}${curriculum ? ' has-slide-dock' : ''}`} aria-label="Study controls">
        {!curriculum ? (
          <button type="button" className="bottom-back" onClick={stepBack} disabled={ply === 0}><ArrowLeft /><span>Back</span></button>
        ) : null}
        {!curriculum ? (
          celebrate && nextChapter ? (
            <button type="button" className="bottom-continue" onClick={() => { setCelebrate(false); goToLesson(nextChapter.id) }}><ArrowRight /><span>Next chapter</span></button>
          ) : (
            <button
              type="button"
              className="bottom-continue"
              onClick={() => { clearMoveFeedback(); stepForward() }}
              disabled={!canStepForward}
            >
              <ArrowRight /><span>Next</span>
            </button>
          )
        ) : null}
        {!liveClassMode ? (
          <button
            type="button"
            className={toolsOpen ? 'active' : ''}
            onClick={() => {
              if (toolsOpen) {
                setToolsOpen(false)
                setCoachOpen(false)
                if (mode !== 'training' || !puzzle) enterMode('book')
                return
              }
              setShelfBrowse(false)
              setRailOpen(false)
              setToolsOpen(true)
              setCoachOpen(true)
              if (mode === 'book' || mode === 'learn') enterMode('explorer')
            }}
            aria-pressed={toolsOpen}
          >
            <Sparkles /><span>Tools</span>
          </button>
        ) : null}
        <button
          type="button"
          className={railOpen && shelfBrowse ? 'active' : ''}
          onClick={() => {
            if (railOpen && shelfBrowse) {
              setRailOpen(false)
              setShelfBrowse(false)
              return
            }
            setCoachOpen(false)
            setToolsOpen(false)
            setShelfBrowse(true)
            setRailOpen(true)
          }}
        >
          <BookOpen /><span>Library</span>
        </button>
      </nav>
    </main>
  )
}