'use client'

import type { CSSProperties, PointerEvent } from 'react'
import { useRef } from 'react'
import type { Chess } from 'chess.js'
import type { AnnotationColor, ArrowMark, BoardTheme, PieceStyle, PieceTheme, Square, SquareMark } from '@atelier/chess'
import { annotationColors, arrowGeometry, squareCenter } from '@/lib/board/arrows'
import { PieceArt } from '@/components/piece-sets'
import { CommentBubble } from '@/components/comment-bubble'
import { evalWhiteShare, formatEval } from '@/lib/research/eval-format'

export type BoardPosition = ReturnType<Chess['board']>
export type { AnnotationColor, ArrowMark as ArrowAnnotation, BoardTheme, PieceStyle, PieceTheme, Square as BoardSquare, SquareMark as SquareAnnotation }

const files = 'abcdefgh'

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
  const drag = useRef<{ square: Square; x: number; y: number } | null>(null)
  const whiteShare = evalWhiteShare(evalCp, evalMate)
  const evalLabel = formatEval(evalCp, evalMate)

  function endDrag(event: PointerEvent<HTMLButtonElement>) {
    const start = drag.current
    drag.current = null
    if (!start) return
    const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8
    if (!moved || !canDrag) return
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-square]')
    const to = target?.getAttribute('data-square')
    if (!to || to === start.square) return
    ;(onSquareDrag ?? onMove)(start.square, to as Square)
  }

  return (
    <div className={`board-frame${showEval ? ' with-eval' : ''}${boardPulse ? ` pulse-${boardPulse}` : ''}`}>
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
      <div className={`board-grid board-${boardTheme}`} role="grid" aria-label="Chessboard. Select or drag a piece to a highlighted legal destination.">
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
              onClick={() => onSquareClick(name)}
              onPointerDown={(event) => {
                if (event.button !== 0) return
                event.currentTarget.setPointerCapture(event.pointerId)
                drag.current = { square: name, x: event.clientX, y: event.clientY }
              }}
              onPointerUp={endDrag}
            >
              {piece && <PieceArt piece={piece} theme={pieceTheme} style={pieceStyle} />}
              {isLegal && <span className={piece ? 'capture-ring' : 'legal-dot'} aria-hidden="true" />}
              {mark && <span className={`square-mark symbol-${mark.symbol}`} style={markStyle} aria-hidden="true">{mark.symbol === 'good' ? '!' : mark.symbol === 'question' ? '?' : mark.symbol === 'x' ? '×' : ''}</span>}
              {column === (flipped ? 7 : 0) && <span className={`coordinate rank-coordinate ${isLight ? 'coord-light' : 'coord-dark'}`}>{rank}</span>}
              {row === (flipped ? 0 : 7) && <span className={`coordinate file-coordinate ${isLight ? 'coord-light' : 'coord-dark'}`}>{file}</span>}
            </button>
          )
        }))}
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
