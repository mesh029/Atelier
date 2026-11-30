import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createSession, currentNode, forward, treeFromPgn, mainlineSans } from './index'

describe('cap playback', () => {
  it('can step forward with comments and arrows', () => {
    const src = readFileSync(resolve(__dirname, '../../../web/lib/samples/capablanca.ts'), 'utf8')
    const match = src.match(/export const corzoCapablancaPgn = `([\s\S]*?)`/)!
    const tree = treeFromPgn(match[1])
    let session = createSession(tree)
    const seen: string[] = []
    for (let i = 0; i < 12; i++) {
      session = forward(session)
      const node = currentNode(session)
      if (node.comment || node.arrows.length) seen.push(`${node.san}:${node.comment?.slice(0,40)}|a${node.arrows.length}`)
    }
    expect(mainlineSans(tree).length).toBeGreaterThan(20)
    expect(seen.length).toBeGreaterThan(0)
    console.log(seen)
  })
})
