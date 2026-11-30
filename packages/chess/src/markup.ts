import type { AnnotationColor, AnnotationSymbol, ArrowMark, Square, SquareMark } from './types'
import { isSquare } from './types'

export function annotationColor(code: string): AnnotationColor {
  if (code.toUpperCase() === 'B') return 'blue'
  if (code.toUpperCase() === 'R') return 'coral'
  return 'gold'
}

export function readCommentMarkup(comment: string): { text: string; arrows: ArrowMark[]; marks: SquareMark[] } {
  const arrows: ArrowMark[] = []
  const marks: SquareMark[] = []
  for (const match of comment.matchAll(/\[%csl\s+([^\]]+)\]/gi)) {
    for (const item of match[1].matchAll(/([GRYB])([a-h][1-8])/gi)) {
      if (!isSquare(item[2])) continue
      marks.push({ square: item[2], color: annotationColor(item[1]), symbol: 'circle' satisfies AnnotationSymbol })
    }
  }
  for (const match of comment.matchAll(/\[%cal\s+([^\]]+)\]/gi)) {
    for (const item of match[1].matchAll(/([GRYB])([a-h][1-8])([a-h][1-8])/gi)) {
      if (!isSquare(item[2]) || !isSquare(item[3])) continue
      arrows.push({ from: item[2], to: item[3], color: annotationColor(item[1]) })
    }
  }
  const text = comment.replace(/\[%c(?:al|sl)\s+[^\]]*\]/gi, '').replace(/\s+/g, ' ').trim()
  return { text, arrows, marks }
}
