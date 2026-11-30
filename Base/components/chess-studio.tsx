'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Chess, type Move } from 'chess.js'
import { useMemo, useRef, useState } from 'react'
import { parseAnnotatedPgn, sampleAnnotatedPgn } from '@/lib/pgn-study'
import { ArrowLeft, ArrowRight, BookOpen, ChevronDown, CircleHelp, Compass, GraduationCap, Lightbulb, Moon, Monitor, RotateCcw, Settings2, Smartphone, Sparkles, Sun, Undo2, Volume2, WandSparkles } from 'lucide-react'
import { recordChessProgress, type ProgressEvent } from '@/app/actions/progress'
import { authClient } from '@/lib/auth-client'
import type { ChessProgress } from '@/lib/progress'
import { ChessBoard, type AnnotationColor, type AnnotationSymbol, type ArrowAnnotation, type BoardPosition, type BoardSquare, type BoardTheme, type PieceTheme, type SquareAnnotation } from '@/components/chess-board'
import { ModePanel, ProgressRail, chapters, type CommentNote, type PlayedMove, type StudioMode } from '@/components/studio-panels'

const boardThemes: { id: BoardTheme; label: string; light: string; dark: string }[] = [
  { id: 'meadow', label: 'Meadow', light: '#eeeed2', dark: '#55713d' },
  { id: 'ocean', label: 'Harbor', light: '#dce7e8', dark: '#547d88' },
  { id: 'clay', label: 'Terracotta', light: '#f0dfca', dark: '#a66b4b' },
]
// Each pair keeps White/Black piece silhouettes distinct against every board palette.
const pieceThemes: { id: PieceTheme; label: string; light: string; dark: string }[] = [
  { id: 'classic', label: 'Classic', light: '#fffdf4', dark: '#343a31' },
  { id: 'porcelain', label: 'Porcelain', light: '#ffffff', dark: '#202a35' },
  { id: 'sage', label: 'Sage & plum', light: '#eef3e4', dark: '#533b55' },
]
const pieceValues = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const lessonIds: Record<string, string> = { italian: 'italian-game-opening', principles: 'castle-to-safety', tactics: 'knight-fork' }
type Player = { name: string; email: string } | null
type Tool = 'move' | 'arrow' | 'mark' | 'comment'

export function ChessStudio({ player, initialProgress }: { player: Player; initialProgress: ChessProgress }) {
  const router = useRouter()
  const gameRef = useRef<Chess | null>(null)
  if (!gameRef.current) gameRef.current = new Chess()
  const [board, setBoard] = useState<BoardPosition>(() => new Chess().board())
  const [selected, setSelected] = useState<BoardSquare | null>(null)
  const [legalTargets, setLegalTargets] = useState<BoardSquare[]>([])
  const [moves, setMoves] = useState<PlayedMove[]>([])
  const [moveCursor, setMoveCursor] = useState(0)
  const [lastMove, setLastMove] = useState<{ from: BoardSquare; to: BoardSquare } | null>(null)
  const [flipped, setFlipped] = useState(false)
  const [darkMode, setDarkMode] = useState(false)
  const [mobileApp, setMobileApp] = useState(false)
  const [pieceTheme, setPieceTheme] = useState<PieceTheme>('classic')
  const [boardTheme, setBoardTheme] = useState<BoardTheme>('meadow')
  const [showThemes, setShowThemes] = useState(false)
  const [mode, setMode] = useState<StudioMode>('learn')
  const [chapter, setChapter] = useState(chapters[0])
  const [studyTitle, setStudyTitle] = useState('')
  const [startFen, setStartFen] = useState(() => new Chess().fen())
  const [tool, setTool] = useState<Tool>('move')
  const [annotationColor, setAnnotationColor] = useState<AnnotationColor>('gold')
  const [annotationSymbol, setAnnotationSymbol] = useState<AnnotationSymbol>('circle')
  const [annotations, setAnnotations] = useState<SquareAnnotation[]>([])
  const [arrows, setArrows] = useState<ArrowAnnotation[]>([])
  const [arrowDraft, setArrowDraft] = useState<{ from: BoardSquare; color: AnnotationColor } | null>(null)
  const [commentSquare, setCommentSquare] = useState<BoardSquare | null>(null)
  const [comments, setComments] = useState<CommentNote[]>([])
  const [trainingSolved, setTrainingSolved] = useState(false)
  const [trainingFeedback, setTrainingFeedback] = useState('')
  const [progress, setProgress] = useState(initialProgress)
  const [progressNotice, setProgressNotice] = useState('')

  const game = gameRef.current
  const isWhiteToMove = game.turn() === 'w'
  const ply = Math.min(moveCursor, moves.length)
  const visibleAnnotations = annotations.filter((annotation) => annotation.ply === ply)
  const visibleArrows = arrows.filter((arrow) => arrow.ply === ply)
  const visibleComments = comments.filter((comment) => comment.ply === ply)
  const candidates = useMemo(() => {
    const current = new Chess(game.fen())
    // Explorer ordering favors captures, central control, and early piece development.
    return current.moves({ verbose: true }).sort((a, b) => {
      const weight = (move: Move) => {
        const capture = move.captured ? pieceValues[move.captured] * 2 : 0
        const center = ['d4', 'e4', 'd5', 'e5'].includes(move.to) ? 1.5 : 0
        const develop = ['b1', 'g1', 'b8', 'g8'].includes(move.from) && ['c3', 'f3', 'c6', 'f6'].includes(move.to) ? 1 : 0
        return capture + center + develop
      }
      return weight(b) - weight(a)
    })
  }, [board])

  const analysis = useMemo(() => {
    let white = 0
    let black = 0
    for (const row of board) for (const piece of row) {
      if (!piece) continue
      if (piece.color === 'w') white += pieceValues[piece.type]
      else black += pieceValues[piece.type]
    }
    const score = Math.max(-9.9, Math.min(9.9, (white - black) / 3))
    const text = game.isCheckmate()
      ? 'Checkmate. The game is over; use the move list to inspect the final sequence.'
      : game.isCheck()
        ? 'The side to move is in check. Prioritize king safety and forcing replies.'
        : score > 1
          ? 'White has a material edge. Look for a safe way to convert it.'
          : score < -1
            ? 'Black has a material edge. White should look for activity and counterplay.'
            : 'Material is balanced. Compare development and king safety before choosing a plan.'
    return { score, text }
  }, [board, game])

  function refreshGame(nextGame: Chess, nextMoves = moves, cursor = nextMoves.length) {
    gameRef.current = nextGame
    setBoard(nextGame.board())
    setMoveCursor(cursor)
    const previous = cursor > 0 ? nextMoves[cursor - 1] : null
    setLastMove(previous ? { from: previous.from, to: previous.to } : null)
    setSelected(null)
    setLegalTargets([])
  }

  function navigateToPly(index: number) {
    const safeIndex = Math.max(0, Math.min(index, moves.length))
    const replay = new Chess(startFen)
    for (const move of moves.slice(0, safeIndex)) replay.move(move.san)
    refreshGame(replay, moves, safeIndex)
  }

  function saveProgress(event: ProgressEvent) {
    if (!player) {
      setProgressNotice('Sign in to save progress across devices.')
      return
    }
    setProgressNotice('')
    void recordChessProgress(event)
      .then(setProgress)
      .catch(() => setProgressNotice('Progress could not be saved. Please try again.'))
  }

  function applyMove(from: BoardSquare, to: BoardSquare) {
    if (tool !== 'move') return
    const activeGame = gameRef.current
    if (!activeGame) return
    let played: Move | null = null
    try {
      played = activeGame.move({ from, to, promotion: 'q' })
    } catch {
      played = null
    }
    if (!played) return

    const record: PlayedMove = { from: played.from as BoardSquare, to: played.to as BoardSquare, san: played.san, color: played.color }
    setAnnotations((current) => current.filter((annotation) => annotation.ply <= ply))
    setArrows((current) => current.filter((arrow) => arrow.ply <= ply))
    setComments((current) => current.filter((comment) => comment.ply <= ply))
    const nextMoves = [...moves.slice(0, ply), record]
    setMoves(nextMoves)
    refreshGame(activeGame, nextMoves, nextMoves.length)

    if (mode === 'training' && !trainingSolved) {
      const correct = from === 'e2' && to === 'e4'
      if (correct) {
        setTrainingSolved(true)
        setTrainingFeedback('')
        saveProgress({ type: 'exerciseSolved', move: played.san })
      } else {
        setTrainingFeedback('Not quite. Reset the position and try the central pawn move.')
        saveProgress({ type: 'attempt', move: played.san })
      }
    }
  }

  function clickSquare(square: BoardSquare) {
    if (tool === 'arrow') {
      if (!arrowDraft) setArrowDraft({ from: square, color: annotationColor })
      else if (arrowDraft.from === square) setArrowDraft(null)
      else {
        setArrows((current) => [...current, { from: arrowDraft.from, to: square, color: arrowDraft.color, ply }])
        setArrowDraft(null)
      }
      return
    }
    if (tool === 'mark') {
      setAnnotations((current) => current.some((mark) => mark.square === square && mark.ply === ply)
        ? current.filter((mark) => !(mark.square === square && mark.ply === ply))
        : [...current, { square, color: annotationColor, symbol: annotationSymbol, ply }])
      return
    }
    if (tool === 'comment') {
      setCommentSquare(square)
      return
    }

    if (selected && legalTargets.includes(square)) {
      applyMove(selected, square)
      setSelected(null)
      setLegalTargets([])
      return
    }
    const [rank, file] = [8 - Number(square[1]), 'abcdefgh'.indexOf(square[0])]
    const piece = board[rank]?.[file]
    if (piece && piece.color === game.turn()) {
      setSelected(square)
      setLegalTargets(game.moves({ square, verbose: true }).map((move) => move.to as BoardSquare))
      return
    }
    setSelected(null)
    setLegalTargets([])
  }

  function loadStudy(pgn: string) {
    try {
      const study = parseAnnotatedPgn(pgn)
      const initialGame = new Chess(study.startFen)
      setStudyTitle(study.title)
      setStartFen(study.startFen)
      setMoves(study.moves)
      setAnnotations(study.annotations)
      setArrows(study.arrows)
      setComments(study.comments)
      setArrowDraft(null)
      setCommentSquare(null)
      setTool('move')
      setMode('book')
      refreshGame(initialGame, study.moves, 0)
      return null
    } catch {
      return 'This PGN could not be read. Check the moves and try again.'
    }
  }

  function resetBoard(training = false) {
    const freshGame = new Chess()
    setStartFen(freshGame.fen())
    setStudyTitle('')
    gameRef.current = freshGame
    setBoard(freshGame.board())
    setMoves([])
    setMoveCursor(0)
    setLastMove(null)
    setSelected(null)
    setLegalTargets([])
    setAnnotations([])
    setArrows([])
    setArrowDraft(null)
    setCommentSquare(null)
    setComments([])
    setTrainingSolved(false)
    setTrainingFeedback('')
    if (training) setMode('training')
  }

  function completeLesson() {
    const lessonId = lessonIds[chapter.id]
    if (progress.completedLessonIds.includes(lessonId)) return
    saveProgress({ type: 'lessonComplete', lessonId, chapterId: chapter.id })
  }

  function selectTool(nextTool: Tool) {
    setTool(nextTool)
    setSelected(null)
    setLegalTargets([])
    if (nextTool !== 'arrow') setArrowDraft(null)
    if (nextTool === 'comment') setMode('annotations')
  }

  const pgn = moves.slice(0, ply).map((move, index) => `${index % 2 === 0 ? `${Math.floor(index / 2) + 1}. ` : ''}${move.san}`).join('  ')
  return (
    <main className={`chess-app${darkMode ? ' dark-mode' : ''}${mobileApp ? ' app-mode' : ''}`}>
      <header className="topbar">
        <Link className="brand" href="/" aria-label="Atelier Chess home"><span className="brand-mark">♞</span><span>atelier<span className="brand-dot">.</span></span></Link>
        <nav className="main-nav" aria-label="Chess learning modes">
          {([
            ['learn', <GraduationCap key="learn" />, 'Learn'],
            ['book', <BookOpen key="book" />, 'Book'],
            ['explorer', <Compass key="explorer" />, 'Explore'],
            ['training', <Sparkles key="training" />, 'Train'],
            ['analysis', <Lightbulb key="analysis" />, 'Analysis'],
          ] as const).map(([id, icon, label]) => <button key={id} type="button" className={mode === id ? 'nav-active' : ''} onClick={() => setMode(id)} aria-current={mode === id ? 'page' : undefined}>{icon}{label}</button>)}
        </nav>
        <div className="top-actions">
          <button className="app-mode-toggle" type="button" onClick={() => setMobileApp((current) => !current)} aria-label={mobileApp ? 'Switch to web preview' : 'Preview mobile app'} aria-pressed={mobileApp}>{mobileApp ? <Monitor /> : <Smartphone />}<span>{mobileApp ? 'Web preview' : 'App preview'}</span></button>
          <button className="icon-button theme-toggle" type="button" onClick={() => setDarkMode((current) => !current)} aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'} title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}>{darkMode ? <Sun /> : <Moon />}</button>
          <button className="icon-button" type="button" aria-label="Help and keyboard guidance" title="Choose a mode, select a piece, then choose a legal destination"><CircleHelp /></button>
          {player ? <button className="profile-button" type="button" onClick={async () => { await authClient.signOut(); router.refresh() }} title="Sign out"><span className="avatar">{player.name.slice(0, 1).toUpperCase()}</span><span>{player.name}</span><ChevronDown /></button> : <Link className="sign-in-link" href="/sign-in">Sign in</Link>}
        </div>
      </header>

      <div className="workspace">
        <ProgressRail progress={progress} selectedChapter={chapter} onSelectChapter={setChapter} onCompleteLesson={completeLesson} signedIn={Boolean(player)} lessonCompleted={progress.completedLessonIds.includes(lessonIds[chapter.id])} />
        <section className="lesson-area" aria-label="Chess study workspace">
          <div className="lesson-heading">
            <div><div className="eyebrow">{chapter.subtitle} <span className="eyebrow-separator">/</span> {mode.toUpperCase()}</div><h2>{mode === 'training' ? 'Find the central move' : mode === 'book' ? studyTitle || chapter.title : mode === 'explorer' ? 'Explore the position' : mode === 'analysis' ? 'Understand the position' : mode === 'annotations' ? 'Annotate your line' : 'Castle to safety'}</h2><p>{mode === 'training' ? 'Recreate the key idea and solve the exercise on the live board.' : mode === 'book' ? studyTitle ? 'Follow the annotated main line, with original commentary and board marks.' : 'A chapter beside the board, so the ideas stay connected to the position.' : mode === 'explorer' ? 'Try legal alternatives and compare how each line develops.' : mode === 'analysis' ? 'A clear material snapshot and practical guidance for the next decision.' : mode === 'annotations' ? 'Draw plans, mark important squares, and attach notes to the board.' : 'Move your king out of the center and bring your rook into play.'}</p></div>
            <button className="more-button" type="button" aria-label="Reset position" title="Reset position" onClick={() => resetBoard(mode === 'training')}><RotateCcw /></button>
          </div>

          <div className="board-layout">
            <div className="board-column">
              <div className="player-card opponent"><div className="player-avatar opponent-avatar">♟</div><div className="player-info"><strong>{studyTitle || 'Study position'}</strong><span>{studyTitle ? 'Annotated PGN' : chapter.title} · {isWhiteToMove ? 'White' : 'Black'} to move</span></div><div className="rating-pill">OPENING</div></div>
              <ChessBoard board={board} selected={selected} legalTargets={legalTargets} lastMove={lastMove} flipped={flipped} pieceTheme={pieceTheme} boardTheme={boardTheme} annotations={visibleAnnotations} arrows={visibleArrows} arrowDraft={arrowDraft} hintSquare={mode === 'training' && trainingSolved ? 'e4' : null} onSquareClick={clickSquare} onMove={applyMove} canDrag={tool === 'move'} />
              <div className="player-card you"><div className="player-avatar you-avatar">{player?.name.slice(0, 1).toUpperCase() ?? 'A'}</div><div className="player-info"><strong>{player?.name ?? 'Guest player'} <span className="you-tag">{player ? 'YOU' : 'GUEST'}</span></strong><span>Learning · {isWhiteToMove ? 'White' : 'Black'} to move</span></div><div className="rating-pill">{progress.accuracy}% ACC</div></div>
              <div className="board-tools" role="toolbar" aria-label="Board controls">
                <div className="tool-group"><button type="button" className={tool === 'move' ? 'tool-active' : ''} onClick={() => selectTool('move')} aria-label="Move pieces" aria-pressed={tool === 'move'} title="Move pieces"><Compass /></button><button type="button" className={tool === 'arrow' ? 'tool-active' : ''} onClick={() => selectTool('arrow')} aria-label="Draw arrows" aria-pressed={tool === 'arrow'} title="Draw arrows"><span className="arrow-tool-icon">↗</span></button><button type="button" className={tool === 'mark' ? 'tool-active' : ''} onClick={() => selectTool('mark')} aria-label="Mark squares" aria-pressed={tool === 'mark'} title="Mark squares"><span className="mark-tool-icon" /></button><button type="button" className={tool === 'comment' ? 'tool-active' : ''} onClick={() => selectTool('comment')} aria-label="Add a comment" aria-pressed={tool === 'comment'} title="Add a comment"><WandSparkles /></button></div>
                <span className="tool-divider" />
                <button type="button" onClick={() => navigateToPly(ply - 1)} disabled={ply === 0} aria-label="Previous move" title="Previous move"><ArrowLeft /></button>
                <button type="button" onClick={() => navigateToPly(ply + 1)} disabled={ply >= moves.length} aria-label="Next move" title="Next move"><ArrowRight /></button>
                <button type="button" onClick={() => setFlipped((current) => !current)} aria-label="Flip board" title="Flip board"><RotateCcw /></button>
                <button type="button" onClick={() => resetBoard(mode === 'training')} aria-label="Reset board" title="Reset board"><Undo2 /></button>
                <button className="sound-button" type="button" aria-label="Sound settings" title="Sound is off"><Volume2 /></button>
                <span className="tool-spacer" />
                <button type="button" onClick={() => setShowThemes((current) => !current)} aria-label="Board and piece themes" aria-expanded={showThemes} title="Board and piece themes"><Settings2 /></button>
              </div>
              {showThemes && <div className="theme-panel" role="group" aria-label="Board and piece themes">
                <div className="theme-panel-section"><strong>BOARD</strong><div className="theme-choice-row">{boardThemes.map((theme) => <button key={theme.id} type="button" className={`theme-choice${boardTheme === theme.id ? ' active' : ''}`} onClick={() => setBoardTheme(theme.id)} aria-pressed={boardTheme === theme.id}><span className="theme-swatch"><i style={{ backgroundColor: theme.light }} /><i style={{ backgroundColor: theme.dark }} /></span>{theme.label}</button>)}</div></div>
                <div className="theme-panel-section"><strong>PIECES</strong><div className="theme-choice-row">{pieceThemes.map((theme) => <button key={theme.id} type="button" className={`theme-choice${pieceTheme === theme.id ? ' active' : ''}`} onClick={() => setPieceTheme(theme.id)} aria-pressed={pieceTheme === theme.id}><span className="theme-swatch"><i style={{ backgroundColor: theme.light }} /><i style={{ backgroundColor: theme.dark }} /></span>{theme.label}</button>)}</div></div>
              </div>}
              <div className="move-strip" aria-label="Move history">
                <div className="history-heading"><span>MOVE HISTORY</span><span>{moves.length} PLY</span></div>
                {pgn ? <div className="pgn-line">{moves.slice(0, ply).map((move, index) => {
                  const movePly = index + 1
                  const moveMarks = annotations.filter((annotation) => annotation.ply === movePly)
                  const moveArrows = arrows.filter((arrow) => arrow.ply === movePly)
                  const moveComments = comments.filter((comment) => comment.ply === movePly)
                  const hasNotes = moveMarks.length + moveArrows.length + moveComments.length > 0
                  return <span className="move-entry" key={`${move.from}-${move.to}-${index}`}><span>{index % 2 === 0 ? `${Math.floor(index / 2) + 1}. ` : ''}</span><button type="button" onClick={() => navigateToPly(movePly)} aria-label={`Go to move ${movePly}, ${move.san}${hasNotes ? ', has annotations' : ''}`}>{move.san}</button>{hasNotes && <span className="move-note-markers" aria-label={`${moveMarks.length} square marks, ${moveArrows.length} arrows, ${moveComments.length} comments`} title={`${moveMarks.length} square marks · ${moveArrows.length} arrows · ${moveComments.length} comments`}>{moveMarks.length > 0 && <span className="move-note-count mark-count">● {moveMarks.length}</span>}{moveArrows.length > 0 && <span className="move-note-count arrow-count">↗ {moveArrows.length}</span>}{moveComments.length > 0 && <span className="move-note-count comment-count">▤ {moveComments.length}</span>}</span>}{' '}</span>
                })}</div> : <p className="move-empty">Your moves will appear here.</p>}
                <div className="position-notes" aria-live="polite" aria-label={`Annotations at position after ${ply === 0 ? 'the start' : `move ${ply}`}`}>
                  {visibleAnnotations.map((annotation, index) => <span className={`position-note note-${annotation.color}`} key={`mark-${annotation.square}-${index}`} title={`${annotation.symbol} on ${annotation.square}`}>{annotation.symbol === 'circle' ? '○' : annotation.symbol === 'good' ? '!' : annotation.symbol === 'question' ? '?' : '×'} {annotation.square}</span>)}
                  {visibleArrows.map((arrow, index) => <span className={`position-note note-${arrow.color}`} key={`arrow-${arrow.from}-${arrow.to}-${index}`}>↗ {arrow.from}–{arrow.to}</span>)}
                  {visibleComments.map((comment, index) => <span className="position-note note-comment" key={`comment-${comment.square}-${index}`}>{comment.square}: {comment.text}</span>)}
                  {!visibleAnnotations.length && !visibleArrows.length && !visibleComments.length && <span className="position-note-empty">No annotations at this position</span>}
                </div>
              </div>
            </div>

            <ModePanel mode={mode} chapter={chapter} onSelectChapter={setChapter} candidates={candidates} onExploreMove={(move) => applyMove(move.from as BoardSquare, move.to as BoardSquare)} trainingSolved={trainingSolved} trainingFeedback={trainingFeedback} onResetTraining={() => resetBoard(true)} analysisScore={analysis.score} analysisText={analysis.text} annotationColor={annotationColor} onAnnotationColor={setAnnotationColor} annotationSymbol={annotationSymbol} onAnnotationSymbol={setAnnotationSymbol} commentSquare={commentSquare} comments={visibleComments} onCommentSquare={setCommentSquare} onAddComment={(text) => { if (commentSquare) setComments((current) => [...current, { square: commentSquare, text, ply }]) }} studyTitle={studyTitle} onLoadSample={() => loadStudy(sampleAnnotatedPgn)} onImportPgn={loadStudy} />
          </div>
          {progressNotice && <p className="progress-notice" role="status">{progressNotice} {!player && <Link href="/sign-in">Sign in</Link>}</p>}
          <div className="bottom-note"><span>LEARN AT YOUR OWN PACE</span><span>{chapter.subtitle} <span className="note-divider">·</span> {progress.completedLessons}/{chapters.length} LESSONS</span></div>
        </section>
      </div>

      {mobileApp && <nav className="app-bottom-actions" aria-label="Study controls"><button type="button" onClick={() => navigateToPly(ply - 1)} disabled={ply === 0}><ArrowLeft /><span>Previous</span></button><button type="button" onClick={() => navigateToPly(ply + 1)} disabled={ply >= moves.length}><ArrowRight /><span>Next</span></button><button type="button" className={mode === 'book' ? 'active' : ''} onClick={() => setMode(mode === 'book' ? 'learn' : 'book')}><BookOpen /><span>Book</span></button><button type="button" className={mode === 'training' ? 'active' : ''} onClick={() => setMode(mode === 'training' ? 'learn' : 'training')}><Lightbulb /><span>{mode === 'training' ? 'Training' : 'Practice'}</span></button></nav>}
    </main>
  )
}
