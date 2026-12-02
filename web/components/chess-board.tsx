'use client'

import type { CSSProperties, PointerEvent } from 'react'
import { useEffect, useRef, useState } from 'react'
import type { Chess } from 'chess.js'
import type { AnnotationColor, ArrowMark, BoardTheme, PieceStyle, PieceTheme, Square, SquareMark } from '@atelier/chess'
import { annotationColors, arrowGeometry, squareCenter } from '@/lib/board/arrows'
import { PieceArt } from '@/components/piece-sets'
import { CommentBubble } from '@/components/comment-bubble'
import { evalWhiteShare, formatEval } from '@/lib/research/eval-format'

export type BoardPosition = ReturnType<Chess['board']>
export type { AnnotationColor, ArrowMark as ArrowAnnotation, BoardTheme, PieceStyle, PieceTheme, Square as BoardSquare, SquareMark as SquareAnnotation }

type Flight = {
  key: string
  from: Square
  to: Square
  piece: NonNullable<BoardPosition[number][number]>
  phase: 'start' | 'end'
}

const files = 'abcdefgh'

type DragState = {
  square: Square
  x: number
  y: number
  pointerId: number
  pointerType: string
  dragging: boolean
}

export function ChessBoard({
  board,
  selected,
  legalTargets,
  lastMove,
  flipped,
  pieceTheme,
  pieceStyle = 'staunton',
  boardTheme,
  annotations,
  arrows,
  arrowDraft,
  hintSquare,
  wrongSquares = [],
  boardPulse = null,
  comment,
  commentMove,
  commentVisible = true,
  onDismissComment,
  onSquareClick,
  onMove,
  onSquareDrag,
  canDrag,
  evalCp = null,
  evalMate = null,
  showEval = true,
  evalAnalyzing = false,
  evalDepth = 0,
}: {
  board: BoardPosition
  selected: Square | null
  legalTargets: Square[]
  lastMove: { from: Square; to: Square } | null
  flipped: boolean
  pieceTheme: PieceTheme
  pieceStyle?: PieceStyle
  boardTheme: BoardTheme
  annotations: SquareMark[]
  arrows: ArrowMark[]
  arrowDraft: { from: Square; color: AnnotationColor } | null
  hintSquare: Square | null
  wrongSquares?: Square[]
  boardPulse?: 'wrong' | 'good' | null
  comment?: string | null
  commentMove?: string | null
  commentVisible?: boolean
  onDismissComment?: () => void
  onSquareClick: (square: Square) => void
  onMove: (from: Square, to: Square) => void
  onSquareDrag?: (from: Square, to: Square) => void
  canDrag: boolean
  evalCp?: number | null
  evalMate?: number | null
  showEval?: boolean
  evalAnalyzing?: boolean
  evalDepth?: number
}) {
  const displayedFiles = flipped ? [...files].reverse() : [...files]
  const displayedRanks = flipped ? [1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1]
  const drag = useRef<DragState | null>(null)
  const suppressClick = useRef(false)
  const [dragging, setDragging] = useState(false)
  const [flight, setFlight] = useState<Flight | null>(null)
  const boardRef = useRef(board)
  boardRef.current = board
  const whiteShare = evalWhiteShare(evalCp, evalMate)
  const evalLabel = formatEval(evalCp, evalMate)

  useEffect(() => {
    if (!lastMove) {
      setFlight(null)
      return undefined
    }
    const key = `${lastMove.from}-${lastMove.to}`
    const toFile = files.indexOf(lastMove.to[0])
    const toRank = Number(lastMove.to[1])
    const piece = boardRef.current[8 - toRank]?.[toFile]
    if (!piece) {
      setFlight(null)
      return undefined
    }
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion) {
      setFlight(null)
      return undefined
    }
    setFlight({ key, from: lastMove.from, to: lastMove.to, piece, phase: 'start' })
    let endFrame = 0
    // Double rAF so the start square paints before we transition to the destination.
    // (Strict Mode remounts effects — do not gate on a sticky key ref.)
    const startFrame = window.requestAnimationFrame(() => {
      endFrame = window.requestAnimationFrame(() => {
        setFlight((current) => (current && current.key === key ? { ...current, phase: 'end' } : current))
      })
    })
    const done = window.setTimeout(() => {
      setFlight((current) => (current && current.key === key ? null : current))
    }, 380)
    return () => {
      window.cancelAnimationFrame(startFrame)
      window.cancelAnimationFrame(endFrame)
      window.clearTimeout(done)
    }
  }, [lastMove?.from, lastMove?.to])

  function squarePercent(square: Square) {
    const file = files.indexOf(square[0])
    const rank = Number(square[1])
    const col = flipped ? 7 - file : file
    const row = flipped ? rank - 1 : 8 - rank
    return { left: `${col * 12.5}%`, top: `${row * 12.5}%` }
  }

  function dragThreshold(pointerType: string) {
    // Fingers always wobble a few px; wait longer before treating it as a drag.
    return pointerType === 'touch' || pointerType === 'pen' ? 14 : 8
  }

  function clearDrag(target?: HTMLElement | null, pointerId?: number) {
    const start = drag.current
    drag.current = null
    setDragging(false)
    if (!start || pointerId == null || !target) return
    if (target.hasPointerCapture?.(pointerId)) {
      try { target.releasePointerCapture(pointerId) } catch { /* ignore */ }
    }
  }

  function beginDrag(event: PointerEvent<HTMLButtonElement>) {
    const start = drag.current
    if (!start || start.dragging || !canDrag) return
    start.dragging = true
    setDragging(true)
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* ignore */ }
  }

  function onPointerDown(event: PointerEvent<HTMLButtonElement>, square: Square) {
    if (event.button !== 0) return
    // Do NOT capture yet — early capture + touch-action:none makes taps feel dead on phones.
    drag.current = {
      square,
      x: event.clientX,
      y: event.clientY,
      pointerId: event.pointerId,
      pointerType: event.pointerType || 'mouse',
      dragging: false,
    }
  }

  function onPointerMove(event: PointerEvent<HTMLButtonElement>) {
    const start = drag.current
    if (!start || start.pointerId !== event.pointerId) return
    const dist = Math.hypot(event.clientX - start.x, event.clientY - start.y)
    if (dist >= dragThreshold(start.pointerType)) beginDrag(event)
  }

  function onPointerUp(event: PointerEvent<HTMLButtonElement>) {
    const start = drag.current
    if (!start || start.pointerId !== event.pointerId) {
      clearDrag(event.currentTarget, event.pointerId)
      return
    }

    const wasDragging = start.dragging
    const from = start.square
    clearDrag(event.currentTarget, event.pointerId)

    if (!wasDragging) return

    // A real drag consumed this gesture — don't also fire the synthetic click.
    suppressClick.current = true
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-square]')
    const to = target?.getAttribute('data-square')
    if (!to || to === from) return
    ;(onSquareDrag ?? onMove)(from, to as Square)
  }

  function onPointerCancel(event: PointerEvent<HTMLButtonElement>) {
    clearDrag(event.currentTarget, event.pointerId)
  }

  function handleSquareClick(square: Square) {
    if (suppressClick.current) {
      suppressClick.current = false
      return
    }
    onSquareClick(square)
  }

  return (
    <div className={`board-frame${showEval ? ' with-eval' : ''}${boardPulse ? ` pulse-${boardPulse}` : ''}${dragging ? ' is-dragging' : ''}`}>
      {showEval ? (
        <div
          className={`board-eval${flipped ? ' flipped' : ''}${evalAnalyzing ? ' analyzing' : ''}`}
          aria-label={`Evaluation ${evalLabel} from White${evalAnalyzing ? `, analyzing depth ${evalDepth}` : ''}`}
        >
          <div className="board-eval-track">
            <div className="board-eval-fill" style={{ height: `${whiteShare}%` }} />
            <span className="board-eval-label">{evalLabel}</span>
          </div>
        </div>
      ) : null}
      <div className={`board-grid board-${boardTheme}${dragging ? ' is-dragging' : ''}`} role="grid" aria-label="Chessboard. Select or drag a piece to a highlighted legal destination.">
        {displayedRanks.flatMap((rank) => displayedFiles.map((file) => {
          const name = `${file}${rank}` as Square
          const row = 8 - rank
          const column = files.indexOf(file)
          const piece = board[row][column]
          const isLight = (row + column) % 2 === 0
          const isLastMove = lastMove?.from === name || lastMove?.to === name
          const isLegal = legalTargets.includes(name)
          const isSelected = selected === name
          const isDraft = arrowDraft?.from === name
          const mark = annotations.find((annotation) => annotation.square === name)
          const markStyle = mark ? ({ '--annotation-color': annotationColors[mark.color] } as CSSProperties) : undefined
          return (
            <button
              key={name}
              type="button"
              role="gridcell"
              data-square={name}
              draggable={false}
              aria-label={`${name}${piece ? ` ${piece.color === 'w' ? 'white' : 'black'} ${piece.type}` : ''}${isLegal ? ', legal move' : ''}`}
              aria-selected={isSelected}
              className={`square ${isLight ? 'light-square' : 'dark-square'}${isLastMove ? ' last-move' : ''}${isSelected ? ' selected-square' : ''}${isDraft ? ' annotation-draft' : ''}${hintSquare === name ? ' hint-square' : ''}${wrongSquares.includes(name) ? ' wrong-square' : ''}`}
              onClick={() => handleSquareClick(name)}
              onPointerDown={(event) => onPointerDown(event, name)}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerCancel}
            >
              {piece ? (
                <PieceArt
                  piece={piece}
                  theme={pieceTheme}
                  style={pieceStyle}
                  className={[
                    flight && flight.to === name ? 'piece-in-flight' : '',
                    !flight && lastMove?.to === name ? 'piece-just-arrived' : '',
                  ].filter(Boolean).join(' ') || undefined}
                />
              ) : null}
              {isLegal && <span className={piece ? 'capture-ring' : 'legal-dot'} aria-hidden="true" />}
              {mark && <span className={`square-mark symbol-${mark.symbol}`} style={markStyle} aria-hidden="true">{mark.symbol === 'good' ? '!' : mark.symbol === 'question' ? '?' : mark.symbol === 'x' ? '×' : ''}</span>}
              {column === (flipped ? 7 : 0) && <span className={`coordinate rank-coordinate ${isLight ? 'coord-light' : 'coord-dark'}`}>{rank}</span>}
              {row === (flipped ? 0 : 7) && <span className={`coordinate file-coordinate ${isLight ? 'coord-light' : 'coord-dark'}`}>{file}</span>}
            </button>
          )
        }))}
        {flight ? (
          <div
            className={`piece-flight${flight.phase === 'end' ? ' is-moving' : ''}`}
            style={squarePercent(flight.phase === 'start' ? flight.from : flight.to)}
            aria-hidden="true"
          >
            <PieceArt piece={flight.piece} theme={pieceTheme} style={pieceStyle} />
          </div>
        ) : null}
        <svg className="annotation-layer" viewBox="0 0 800 800" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <filter id="arrow-soft" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="1" stdDeviation="1.2" floodOpacity="0.25" />
            </filter>
          </defs>
          {arrows.map((arrow, index) => {
            const geometry = arrowGeometry(arrow.from, arrow.to, flipped)
            const color = annotationColors[arrow.color]
            return (
              <g key={`${arrow.from}-${arrow.to}-${index}`} className="board-arrow" opacity={geometry.opacity} filter="url(#arrow-soft)">
                <circle cx={geometry.target.cx} cy={geometry.target.cy} r={geometry.target.r} fill={color} opacity="0.16" />
                <polyline
                  points={geometry.points}
                  fill="none"
                  stroke={color}
                  strokeWidth={geometry.strokeWidth}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <polygon points={geometry.head} fill={color} />
              </g>
            )
          })}
          {arrowDraft && (() => {
            const center = squareCenter(arrowDraft.from, flipped)
            return <circle cx={center.x} cy={center.y} r="28" fill={annotationColors[arrowDraft.color]} opacity="0.35" />
          })()}
        </svg>
      </div>
      <div className="board-bubble-layer" aria-hidden={!(commentVisible && comment)}>
        <CommentBubble
          text={comment || ''}
          moveSan={commentMove}
          anchor={lastMove?.to ?? null}
          flipped={flipped}
          visible={Boolean(commentVisible && comment)}
          onDismiss={onDismissComment}
        />
      </div>
    </div>
  )
}
