import type { AnnotationColor, Square } from '@atelier/chess'

const files = 'abcdefgh'

/** Chess.com-like annotation palette — vivid, readable over both light and dark squares. */
export const annotationColors: Record<AnnotationColor, string> = {
  gold: '#e6b422',
  blue: '#2b8fd8',
  coral: '#e45b4c',
}

type Point = { x: number; y: number }

export function squareCenter(square: Square, flipped: boolean, cell = 100): Point {
  const file = files.indexOf(square[0])
  const rank = Number(square[1])
  return {
    x: (flipped ? 7 - file : file) * cell + cell / 2,
    y: (flipped ? rank - 1 : 8 - rank) * cell + cell / 2,
  }
}

function isKnightJump(dx: number, dy: number) {
  const ax = Math.abs(dx)
  const ay = Math.abs(dy)
  return (ax === 100 && ay === 200) || (ax === 200 && ay === 100)
}

function knightElbow(start: Point, end: Point): Point {
  const dx = end.x - start.x
  const dy = end.y - start.y
  if (Math.abs(dx) > Math.abs(dy)) {
    return { x: start.x + dx, y: start.y }
  }
  return { x: start.x, y: start.y + dy }
}

function offsetPoint(a: Point, b: Point, distance: number): Point {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const length = Math.hypot(dx, dy) || 1
  return {
    x: a.x + (dx / length) * distance,
    y: a.y + (dy / length) * distance,
  }
}

function perpendicular(a: Point, b: Point): Point {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const length = Math.hypot(dx, dy) || 1
  return { x: -dy / length, y: dx / length }
}

export type ArrowGeometry = {
  /** Polyline through the shaft (rounded stroke). */
  points: string
  head: string
  strokeWidth: number
  opacity: number
  target: { cx: number; cy: number; r: number }
}

/**
 * Chess.com-efficient arrows: round-capped shaft + separate head.
 * Round linecaps remove the sharp origin cut that filled polygons create.
 */
export function arrowGeometry(from: Square, to: Square, flipped: boolean): ArrowGeometry {
  const cell = 100
  const start = squareCenter(from, flipped, cell)
  const end = squareCenter(to, flipped, cell)
  const dx = end.x - start.x
  const dy = end.y - start.y
  const length = Math.hypot(dx, dy) || 1

  const padStart = Math.min(cell * 0.12, length * 0.12)
  const padEnd = Math.min(cell * 0.38, length * 0.32)
  const strokeWidth = cell * (length < cell * 1.2 ? 0.2 : 0.24)
  const headLength = Math.min(cell * 0.38, Math.max(cell * 0.28, length * 0.28))
  const headWidth = cell * 0.28

  const tip = offsetPoint(end, start, padEnd * 0.35)
  const shaftEnd = offsetPoint(tip, start, headLength * 0.72)

  let route: Point[]
  if (isKnightJump(dx, dy)) {
    const elbow = knightElbow(start, end)
    const first = offsetPoint(start, elbow, padStart)
    route = [first, elbow, shaftEnd]
  } else {
    const first = offsetPoint(start, end, padStart)
    route = [first, shaftEnd]
  }

  const toward = route[route.length - 2] ?? route[0]
  const normal = perpendicular(toward, tip)
  const base = shaftEnd
  const head = [
    `${tip.x.toFixed(1)},${tip.y.toFixed(1)}`,
    `${(base.x + normal.x * headWidth).toFixed(1)},${(base.y + normal.y * headWidth).toFixed(1)}`,
    `${(base.x - normal.x * headWidth).toFixed(1)},${(base.y - normal.y * headWidth).toFixed(1)}`,
  ].join(' ')

  return {
    points: route.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' '),
    head,
    strokeWidth,
    opacity: 0.82,
    target: { cx: end.x, cy: end.y, r: cell * 0.4 },
  }
}
