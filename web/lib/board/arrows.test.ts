import { describe, expect, it } from 'vitest'
import { arrowGeometry } from './arrows'

describe('arrowGeometry', () => {
  it('builds a round-capped shaft and head for a rook-like move', () => {
    const geometry = arrowGeometry('e2', 'e4', false)
    expect(geometry.points.split(' ').length).toBeGreaterThanOrEqual(2)
    expect(geometry.head.split(' ').length).toBe(3)
    expect(geometry.strokeWidth).toBeGreaterThan(10)
    expect(geometry.target.cx).toBe(450)
  })

  it('bends knight arrows through an elbow', () => {
    const knight = arrowGeometry('e4', 'f6', false)
    const straight = arrowGeometry('e2', 'e4', false)
    expect(knight.points.split(' ').length).toBeGreaterThan(straight.points.split(' ').length)
  })
})
