import { createTree, mainlineSans, playSan } from './tree'
import { readCommentMarkup } from './markup'
import { START_FEN, type StudyTree } from './types'

const SAN = /^(?:(?:O-O-O|O-O|0-0-0|0-0)|(?:[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?)|(?:[a-h]x[a-h][1-8](?:=[QRBN])?)|(?:[a-h][1-8](?:=[QRBN])?))[+#]?$/

type Token =
  | { kind: 'san'; san: string }
  | { kind: 'number' }
  | { kind: 'comment'; text: string }
  | { kind: 'lparen' }
  | { kind: 'rparen' }
  | { kind: 'result' }
  | { kind: 'prose' }

function normalize(text: string): string {
  return text
    .replace(/\u2026|\.\.\./g, '...')
    .replace(/0-0-0/g, 'O-O-O')
    .replace(/0-0/g, 'O-O')
    .replace(/\r/g, '')
}

export function tokenizeMoveText(text: string): Token[] {
  const source = normalize(text)
  const tokens: Token[] = []
  let index = 0
  while (index < source.length) {
    const rest = source.slice(index)
    if (/^\s/.test(rest)) {
      index += 1
      continue
    }
    if (rest.startsWith('{')) {
      const end = rest.indexOf('}')
      if (end === -1) break
      tokens.push({ kind: 'comment', text: rest.slice(1, end) })
      index += end + 1
      continue
    }
    if (rest.startsWith('(')) {
      tokens.push({ kind: 'lparen' })
      index += 1
      continue
    }
    if (rest.startsWith(')')) {
      tokens.push({ kind: 'rparen' })
      index += 1
      continue
    }
    const result = /^(?:1-0|0-1|1\/2-1\/2|\*)/.exec(rest)
    if (result) {
      tokens.push({ kind: 'result' })
      index += result[0].length
      continue
    }
    const number = /^\d+\.(?:\.\.)?/.exec(rest)
    if (number) {
      tokens.push({ kind: 'number' })
      index += number[0].length
      continue
    }
    const word = /^[^\s(){}]+/.exec(rest)
    if (!word) break
    const raw = word[0].replace(/[!?]+$/g, (marks) => (marks.includes('!') || marks.includes('?') ? '' : marks))
    const cleaned = word[0].replace(/[!?]{1,2}$/g, '')
    if (SAN.test(cleaned) || SAN.test(raw)) tokens.push({ kind: 'san', san: SAN.test(cleaned) ? cleaned : raw })
    else tokens.push({ kind: 'prose' })
    index += word[0].length
  }
  return tokens
}

type Built = { tree: StudyTree; nodeId: string }

function applySan(built: Built, san: string): Built | null {
  const played = playSan(built.tree, built.nodeId, san)
  if (!played) return null
  return { tree: played.tree, nodeId: played.nodeId }
}

function addMarkup(tree: StudyTree, nodeId: string, comment: string) {
  const markup = readCommentMarkup(comment)
  const node = tree.nodes[nodeId]
  tree.nodes[nodeId] = {
    ...node,
    comment: [node.comment, markup.text].filter(Boolean).join(' ').trim(),
    arrows: [...node.arrows, ...markup.arrows],
    marks: [...node.marks, ...markup.marks],
  }
}

function parseFrom(tokens: Token[], start: number, built: Built, stopOnProse: boolean): { tree: StudyTree; nodeId: string; index: number; moves: number } {
  let cursor = start
  let tree = built.tree
  let nodeId = built.nodeId
  let branchId = built.nodeId
  let moves = 0
  while (cursor < tokens.length) {
    const token = tokens[cursor]
    if (token.kind === 'rparen' || token.kind === 'result') break
    if (token.kind === 'number') {
      cursor += 1
      continue
    }
    if (token.kind === 'prose') {
      if (stopOnProse && moves > 0) break
      cursor += 1
      continue
    }
    if (token.kind === 'comment') {
      addMarkup(tree, nodeId, token.text)
      cursor += 1
      continue
    }
    if (token.kind === 'lparen') {
      const nested = parseFrom(tokens, cursor + 1, { tree, nodeId: branchId }, false)
      tree = nested.tree
      cursor = nested.index
      if (tokens[cursor]?.kind === 'rparen') cursor += 1
      continue
    }
    const next = applySan({ tree, nodeId }, token.san)
    if (!next) {
      if (moves === 0) {
        cursor += 1
        continue
      }
      break
    }
    branchId = nodeId
    tree = next.tree
    nodeId = next.nodeId
    moves += 1
    cursor += 1
    const follow = tokens[cursor]
    if (follow?.kind === 'comment') {
      addMarkup(tree, nodeId, follow.text)
      cursor += 1
    }
  }
  return { tree, nodeId, index: cursor, moves }
}

export function treeFromMoveText(text: string, title = 'Imported line', startFen = START_FEN): StudyTree | null {
  const tree = createTree(title, '', startFen)
  const tokens = tokenizeMoveText(text)
  const firstNumber = tokens.findIndex((token) => token.kind === 'number')
  const start = firstNumber === -1 ? 0 : firstNumber
  const parsed = parseFrom(tokens, start, { tree, nodeId: tree.rootId }, true)
  if (parsed.moves === 0) return null
  return parsed.tree
}

export function lineSans(text: string, startFen = START_FEN): string[] {
  const tree = treeFromMoveText(text, 'line', startFen)
  return tree ? mainlineSans(tree) : []
}
