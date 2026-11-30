'use client'

import type { CSSProperties, DragEvent } from 'react'
import type { Chess } from 'chess.js'

export type BoardPosition = ReturnType<Chess['board']>
export type BoardSquare = NonNullable<BoardPosition[number][number]>['square']
export type PieceTheme = 'classic' | 'porcelain' | 'sage'
export type BoardTheme = 'meadow' | 'ocean' | 'clay'
export type AnnotationColor = 'gold' | 'blue' | 'coral'
export type AnnotationSymbol = 'circle' | 'good' | 'question' | 'x'
export type SquareAnnotation = { square: BoardSquare; color: AnnotationColor; symbol: AnnotationSymbol; ply: number }
export type ArrowAnnotation = { from: BoardSquare; to: BoardSquare; color: AnnotationColor; ply: number }

const files = 'abcdefgh'
const palettes: Record<PieceTheme, { light: string; dark: string }> = {
  classic: { light: '#fffdf4', dark: '#343a31' },
  porcelain: { light: '#ffffff', dark: '#202a35' },
  sage: { light: '#eef3e4', dark: '#533b55' },
}
// Gold marks candidate moves, blue marks positional plans, and coral flags cautions.
const annotationColors: Record<AnnotationColor, string> = {
  gold: '#e39b35',
  blue: '#5291cc',
  coral: '#dc6b5e',
}

function PieceArt({ piece, theme }: { piece: NonNullable<BoardPosition[number][number]>; theme: PieceTheme }) {
  const palette = palettes[theme]
  const fill = piece.color === 'w' ? palette.light : palette.dark
  const stroke = piece.color === 'w' ? '#4a5145' : '#f7f5ef'
  const common = { fill, stroke, strokeWidth: 2.1, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }
  const base = <path d="M12 55h40v5H12zM16 50h32l-3 5H19z" {...common} />
  const shapes = {
    p: <><circle cx="32" cy="19" r="8" {...common}/><path d="M27 27c0 7-4 10-7 15l-3 8h30l-3-8c-3-5-7-8-7-15z" {...common}/></>,
    r: <><path d="M16 10h8v8h5v-8h7v8h5v-8h7v14l-4 3v18l4 5H16l4-5V27l-4-3z" {...common}/><path d="M21 33h22M20 46h24" fill="none" stroke={stroke} strokeWidth="1.5"/></>,
    n: <><path d="M17 49c1-10 5-17 15-22l-7-8 11-2 4-9 3 10 8 5-5 5c-1 4 1 9 4 14l3 7z" {...common}/><circle cx="41" cy="19" r="1.7" fill={stroke}/><path d="M20 43h26" fill="none" stroke={stroke} strokeWidth="1.5"/></>,
    b: <><path d="M32 8c-8 6-10 13-5 20-5 5-9 12-10 21h30c-1-9-5-16-10-21 5-7 3-14-5-20z" {...common}/><path d="m28 17 8 9M19 43h26" fill="none" stroke={stroke} strokeWidth="2"/></>,
    q: <><path d="m14 17 10 9 8-14 8 14 10-9-3 15 4 17H13l4-17z" {...common}/><circle cx="14" cy="15" r="3" {...common}/><circle cx="32" cy="10" r="3" {...common}/><circle cx="50" cy="15" r="3" {...common}/><path d="M18 42h28" fill="none" stroke={stroke} strokeWidth="1.5"/></>,
    k: <><path d="M28 7h8v8h8v7h-8v6c7 4 11 11 12 22H16c1-11 5-18 12-22v-6h-8v-7h8z" {...common}/><path d="M18 43h28M32 8v12" fill="none" stroke={stroke} strokeWidth="1.8"/></>,
  }
  return <svg className={`piece-art ${piece.color === 'w' ? 'white-piece' : 'black-piece'}`} viewBox="0 0 64 64" aria-hidden="true">{shapes[piece.type]}{base}</svg>
}

function position(square: BoardSquare, flipped: boolean) {
  const file = files.indexOf(square[0])
  const rank = Number(square[1])
  return {
    x: (flipped ? 7 - file : file) * 100 + 50,
    y: (flipped ? rank - 1 : 8 - rank) * 100 + 50,
  }
}

export function ChessBoard({
  board,
  selected,
  legalTargets,
  lastMove,
  flipped,
  pieceTheme,
  boardTheme,
  annotations,
  arrows,
  arrowDraft,
  hintSquare,
  onSquareClick,
  onMove,
  canDrag,
}: {
  board: BoardPosition
  selected: BoardSquare | null
  legalTargets: BoardSquare[]
  lastMove: { from: BoardSquare; to: BoardSquare } | null
  flipped: boolean
  pieceTheme: PieceTheme
  boardTheme: BoardTheme
  annotations: SquareAnnotation[]
  arrows: ArrowAnnotation[]
  arrowDraft: { from: BoardSquare; color: AnnotationColor } | null
  hintSquare: BoardSquare | null
  onSquareClick: (square: BoardSquare) => void
  onMove: (from: BoardSquare, to: BoardSquare) => void
  canDrag: boolean
}) {
  const displayedFiles = flipped ? [...files].reverse() : [...files]
  const displayedRanks = flipped ? [1,2,3,4,5,6,7,8] : [8,7,6,5,4,3,2,1]

  function startDrag(event: DragEvent<HTMLButtonElement>, square: BoardSquare) {
    if (!canDrag || !board[8 - Number(square[1])][files.indexOf(square[0])]) {
      event.preventDefault()
      return
    }
    event.dataTransfer.setData('text/plain', square)
    event.dataTransfer.effectAllowed = 'move'
  }

  return (
    <div className="board-frame">
      <div className="rank-labels" aria-hidden="true">{displayedRanks.map((rank) => <span key={rank}>{rank}</span>)}</div>
      <div className={`board-grid board-${boardTheme}`} role="grid" aria-label="Chessboard. Select or drag a piece to a highlighted legal destination.">
        {displayedRanks.flatMap((rank) => displayedFiles.map((file) => {
          const name = `${file}${rank}` as BoardSquare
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
              draggable={Boolean(piece) && canDrag}
              aria-label={`${name}${piece ? ` ${piece.color === 'w' ? 'white' : 'black'} ${piece.type}` : ''}${isLegal ? ', legal move' : ''}`}
              aria-selected={isSelected}
              className={`square ${isLight ? 'light-square' : 'dark-square'}${isLastMove ? ' last-move' : ''}${isSelected ? ' selected-square' : ''}${isDraft ? ' annotation-draft' : ''}${hintSquare === name ? ' hint-square' : ''}`}
              onClick={() => onSquareClick(name)}
              onDragStart={(event) => startDrag(event, name)}
              onDragOver={(event) => { if (canDrag) event.preventDefault() }}
              onDrop={(event) => {
                event.preventDefault()
                const from = event.dataTransfer.getData('text/plain') as BoardSquare
                if (from) onMove(from, name)
              }}
            >
              {piece && <PieceArt piece={piece} theme={pieceTheme} />}
              {isLegal && <span className={piece ? 'capture-ring' : 'legal-dot'} aria-hidden="true" />}
              {mark && <span className={`square-mark symbol-${mark.symbol}`} style={markStyle} aria-hidden="true">{mark.symbol === 'good' ? '!' : mark.symbol === 'question' ? '?' : mark.symbol === 'x' ? '×' : ''}</span>}
              {column === (flipped ? 7 : 0) && <span className={`coordinate rank-coordinate ${isLight ? 'coord-light' : 'coord-dark'}`}>{rank}</span>}
              {row === (flipped ? 0 : 7) && <span className={`coordinate file-coordinate ${isLight ? 'coord-light' : 'coord-dark'}`}>{file}</span>}
            </button>
          )
        }))}
        <svg className="annotation-layer" viewBox="0 0 800 800" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            {Object.entries(annotationColors).map(([name, color]) => (
              <marker key={name} id={`arrowhead-${name}`} markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto" markerUnits="strokeWidth"><path d="M0,0 L7,3.5 L0,7 z" fill={color} /></marker>
            ))}
          </defs>
          {arrows.map((arrow, index) => {
            const from = position(arrow.from, flipped)
            const to = position(arrow.to, flipped)
            return <line key={`${arrow.from}-${arrow.to}-${index}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke={annotationColors[arrow.color]} strokeWidth="11" strokeLinecap="round" markerEnd={`url(#arrowhead-${arrow.color})`} />
          })}
        </svg>
      </div>
      <div className="rank-labels bottom-ranks" aria-hidden="true">{displayedFiles.map((file) => <span key={file}>{file}</span>)}</div>
    </div>
  )
}
