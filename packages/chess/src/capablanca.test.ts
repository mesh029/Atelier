import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { mainlineSans, treeFromPgn } from './index'

describe('Capablanca sample PGN', () => {
  it('loads comments and board marks onto the matching plies', () => {
    const src = readFileSync(resolve(__dirname, '../../../web/lib/samples/capablanca.ts'), 'utf8')
    const match = src.match(/export const corzoCapablancaPgn = `([\s\S]*?)`/)
    expect(match).toBeTruthy()
    const tree = treeFromPgn(match![1])
    const sans = mainlineSans(tree)
    expect(sans.at(-1)).toBe('Nd3+')
    expect(sans).toContain('Nxd4')
    const sacrifice = Object.values(tree.nodes).find((node) => node.san === 'Nxd4')
    expect(sacrifice?.comment).toMatch(/returns the piece/i)
    expect(sacrifice?.arrows.length).toBeGreaterThan(0)
    const commented = Object.values(tree.nodes).filter((node) => node.san && node.comment?.replace(/\[[^\]]*\]/g, '').trim())
    // Fully annotated sample: author prose on essentially every ply, not only the opening highlights.
    expect(commented.length).toBeGreaterThanOrEqual(sans.length - 2)
    const late = Object.values(tree.nodes).find((node) => node.san === 'Nd3+')
    expect(late?.comment).toMatch(/fork|mate|material/i)
  })
})
