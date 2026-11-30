'use client'

import { useEffect, useState } from 'react'
import type { Square } from '@atelier/chess'
import { squareCenter } from '@/lib/board/arrows'

export function CommentBubble({
  text,
  moveSan,
  anchor,
  flipped,
  visible,
  onDismiss,
}: {
  text: string
  moveSan?: string | null
  anchor: Square | null
  flipped: boolean
  visible: boolean
  onDismiss?: () => void
}) {
  const [entered, setEntered] = useState(false)

  useEffect(() => {
    if (!visible || !text) {
      setEntered(false)
      return undefined
    }
    const frame = window.requestAnimationFrame(() => setEntered(true))
    return () => window.cancelAnimationFrame(frame)
  }, [visible, text, anchor])

  if (!visible || !text) return null

  const cell = 12.5
  const center = anchor
    ? squareCenter(anchor, flipped, cell)
    : { x: 50, y: 22 }

  // Prefer the open center of the board when the move is near a/h files or edges.
  const nearLeft = center.x < 28
  const nearRight = center.x > 72
  const nearTop = center.y < 28
  const nearBottom = center.y > 72

  let left = center.x
  let top = center.y
  let xShift = '-50%'
  let yShift = '-110%'
  let placement = 'bubble-above tail-center'

  if (nearLeft) {
    left = Math.max(center.x + 10, 34)
    xShift = '-20%'
    placement = 'bubble-above tail-left'
  } else if (nearRight) {
    left = Math.min(center.x - 10, 66)
    xShift = '-80%'
    placement = 'bubble-above tail-right'
  }

  if (nearTop) {
    top = Math.min(center.y + 18, 42)
    yShift = '8%'
    placement = placement.replace('bubble-above', 'bubble-below')
  } else if (nearBottom) {
    top = Math.max(center.y - 18, 58)
    yShift = '-108%'
  } else {
    top = Math.max(18, center.y - 12)
  }

  left = Math.min(72, Math.max(28, left))
  top = Math.min(78, Math.max(16, top))

  return (
    <div
      className={`comment-bubble${entered ? ' comment-bubble-in' : ''} ${placement}`}
      style={{
        left: `${left}%`,
        top: `${top}%`,
        ['--bubble-x' as string]: xShift,
        ['--bubble-y' as string]: yShift,
      }}
      role="status"
      aria-live="polite"
    >
      <div className="comment-bubble-card">
        {moveSan ? <span className="comment-bubble-san">{moveSan}</span> : null}
        <p>{text}</p>
        {onDismiss ? (
          <button type="button" className="comment-bubble-dismiss" onClick={onDismiss} aria-label="Dismiss note">
            ×
          </button>
        ) : null}
      </div>
      <span className="comment-bubble-tail" aria-hidden="true" />
    </div>
  )
}
