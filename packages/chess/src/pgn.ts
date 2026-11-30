import { parse } from '@mliebelt/pgn-parser'
import { createTree, mainlineChild } from './tree'
import { treeFromMoveText } from './notation'
import { readCommentMarkup } from './markup'
import { validateFen } from './fen'
import { START_FEN, type StudyTree } from './types'
import { playSan } from './tree'

type LooseMove = {
  notation?: { notation?: string } | string
  commentAfter?: string
  commentBefore?: string
  commentMove?: string
  commentDiag?: { colorArrows?: string[]; colorFields?: string[]; comment?: string }
  variations?: LooseMove[][]
}

type LooseGame = {
  tags?: Record<string, string> | { name: string; value: string }[]
  moves?: LooseMove[]
  gameComment?: { comment?: string }
}

function tagValue(game: LooseGame, name: string): string {
  if (!game.tags) return ''
  if (Array.isArray(game.tags)) return game.tags.find((tag) => tag.name.toLowerCase() === name.toLowerCase())?.value ?? ''
  const record = game.tags as Record<string, string>
  return record[name] ?? record[name.toLowerCase()] ?? ''
}

function sanOf(move: LooseMove): string | null {
  if (typeof move.notation === 'string') return move.notation
  if (move.notation && typeof move.notation.notation === 'string') return move.notation.notation
  return null
}

function commentOf(move: LooseMove): string {
  const arrows = (move.commentDiag?.colorArrows ?? []).map((arrow) => arrow)
  const fields = move.commentDiag?.colorFields ?? []
  const prose = [move.commentMove, move.commentAfter, move.commentDiag?.comment ?? '']
    .map((part) => part?.trim())
    .filter(Boolean)
  // Parsers often duplicate the same sentence into commentAfter and commentDiag.comment.
  const unique = [...new Set(prose)]
  const diag = [
    arrows.length ? `[%cal ${arrows.join(',')}]` : '',
    fields.length ? `[%csl ${fields.join(',')}]` : '',
  ].filter(Boolean).join(' ')
  return [...unique, diag].filter(Boolean).join(' ')
}

function attach(tree: StudyTree, nodeId: string, comment: string) {
  const markup = readCommentMarkup(comment)
  const node = tree.nodes[nodeId]
  tree.nodes[nodeId] = {
    ...node,
    comment: [node.comment, markup.text].filter(Boolean).join(' ').trim(),
    arrows: [...node.arrows, ...markup.arrows],
    marks: [...node.marks, ...markup.marks],
  }
}

function walk(tree: StudyTree, parentId: string, moves: LooseMove[]): StudyTree {
  let current = tree
  let parent = parentId
  for (const move of moves) {
    const san = sanOf(move)
    if (!san) continue
    const played = playSan(current, parent, san)
    if (!played) break
    attach(played.tree, played.nodeId, commentOf(move))
    current = played.tree
    for (const variation of move.variations ?? []) current = walk(current, parent, variation)
    parent = played.nodeId
  }
  return current
}

export function treeFromPgn(pgn: string): StudyTree {
  let parsed: LooseGame | LooseGame[] | null = null
  try {
    parsed = parse(pgn, { startRule: 'game' }) as LooseGame
  } catch {
    parsed = null
  }
  if (!parsed || Array.isArray(parsed) || !parsed.moves?.length) {
    const fallback = treeFromMoveText(pgn, 'Imported study')
    if (!fallback) throw new Error('This PGN could not be read. Check the moves and try again.')
    return fallback
  }
  const fen = validateFen(tagValue(parsed, 'FEN')) ?? START_FEN
  const title = tagValue(parsed, 'StudyName') || tagValue(parsed, 'ChapterName') || tagValue(parsed, 'Event') || 'Imported study'
  const rooted = createTree(title, tagValue(parsed, 'Opening'), fen)
  if (parsed.gameComment?.comment) attach(rooted, rooted.rootId, parsed.gameComment.comment)
  const filled = walk(rooted, rooted.rootId, parsed.moves)
  if (!mainlineChild(filled, filled.rootId)) throw new Error('This PGN could not be read. Check the moves and try again.')
  return filled
}
