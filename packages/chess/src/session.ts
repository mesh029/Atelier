import { Chess } from 'chess.js'
import { mainlineChild, nodeAt, playSan, updateNode } from './tree'
import type { AnnotationColor, AnnotationSymbol, Square, SquareNote, StudyNode, StudyTree } from './types'

export type Session = {
  tree: StudyTree
  path: string[]
  index: number
}

export function createSession(tree: StudyTree): Session {
  return { tree, path: [tree.rootId], index: 0 }
}

export function currentNode(session: Session): StudyNode {
  return nodeAt(session.tree, session.path[session.index] ?? session.tree.rootId)
}

export function back(session: Session): Session {
  return { ...session, index: Math.max(0, session.index - 1) }
}

export function forward(session: Session): Session {
  const current = currentNode(session)
  if (session.index < session.path.length - 1) {
    return { ...session, index: session.index + 1 }
  }
  const next = mainlineChild(session.tree, current.id)
  if (!next) return session
  return { ...session, path: [...session.path, next.id], index: session.index + 1 }
}

export function goTo(session: Session, nodeId: string): Session {
  const path: string[] = []
  let cursor: StudyNode | undefined = session.tree.nodes[nodeId]
  if (!cursor) return session
  while (cursor) {
    path.push(cursor.id)
    cursor = cursor.parentId ? session.tree.nodes[cursor.parentId] : undefined
  }
  path.reverse()
  return { ...session, path, index: path.length - 1 }
}

export function toMainline(session: Session): Session {
  let index = session.index
  while (index > 0 && !nodeAt(session.tree, session.path[index]).isMainline) index -= 1
  return { ...session, index }
}

export function playUserMove(session: Session, from: Square, to: Square, promotion = 'q'): Session | null {
  const current = currentNode(session)
  const game = new Chess(current.fen)
  let played
  try {
    played = game.move({ from, to, promotion })
  } catch {
    played = null
  }
  if (!played) return null
  return playSanMove(session, played.san)
}

/** Play a legal SAN from the current node (for coach idea taps / explorer). */
export function playSanMove(session: Session, san: string): Session | null {
  const current = currentNode(session)
  const result = playSan(session.tree, current.id, san)
  if (!result) return null
  const path = [...session.path.slice(0, session.index + 1), result.nodeId]
  return { tree: result.tree, path, index: path.length - 1 }
}

export function variationsAt(session: Session): StudyNode[] {
  return currentNode(session).childIds.map((id) => nodeAt(session.tree, id))
}

export function setComment(session: Session, comment: string): Session {
  return { ...session, tree: updateNode(session.tree, currentNode(session).id, { comment }) }
}

export function addArrow(session: Session, from: Square, to: Square, color: AnnotationColor): Session {
  const node = currentNode(session)
  const arrows = [...node.arrows, { from, to, color }]
  return { ...session, tree: updateNode(session.tree, node.id, { arrows }) }
}

export function toggleMark(session: Session, square: Square, color: AnnotationColor, symbol: AnnotationSymbol): Session {
  const node = currentNode(session)
  const exists = node.marks.some((mark) => mark.square === square)
  const marks = exists
    ? node.marks.filter((mark) => mark.square !== square)
    : [...node.marks, { square, color, symbol }]
  return { ...session, tree: updateNode(session.tree, node.id, { marks }) }
}

export function addNote(session: Session, note: SquareNote): Session {
  const node = currentNode(session)
  return { ...session, tree: updateNode(session.tree, node.id, { notes: [...node.notes, note] }) }
}

export function visibleLine(session: Session): StudyNode[] {
  return session.path.slice(0, session.index + 1).map((id) => nodeAt(session.tree, id)).filter((node) => node.san)
}
