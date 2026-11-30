import { Chess } from 'chess.js'
import { createId } from './ids'
import { validateFen } from './fen'
import {
  START_FEN,
  type ArrowMark,
  type Square,
  type SquareMark,
  type SquareNote,
  type StudyNode,
  type StudyTree,
} from './types'

export function emptyNode(partial: Partial<StudyNode> & Pick<StudyNode, 'fen'>): StudyNode {
  return {
    id: partial.id ?? createId('node'),
    parentId: partial.parentId ?? null,
    san: partial.san ?? null,
    from: partial.from ?? null,
    to: partial.to ?? null,
    fen: partial.fen,
    isMainline: partial.isMainline ?? true,
    comment: partial.comment ?? '',
    arrows: partial.arrows ?? [],
    marks: partial.marks ?? [],
    notes: partial.notes ?? [],
    childIds: partial.childIds ?? [],
  }
}

export function createTree(title: string, subtitle = '', fen = START_FEN): StudyTree {
  const root = emptyNode({ fen: validateFen(fen) ?? START_FEN, isMainline: true, san: null })
  return { id: createId('study'), title, subtitle, rootId: root.id, nodes: { [root.id]: root } }
}

export function nodeAt(tree: StudyTree, id: string): StudyNode {
  const node = tree.nodes[id]
  if (!node) throw new Error(`Missing study node ${id}`)
  return node
}

export function mainlineChild(tree: StudyTree, id: string): StudyNode | null {
  const node = nodeAt(tree, id)
  const children = node.childIds.map((childId) => nodeAt(tree, childId))
  return children.find((child) => child.isMainline) ?? children[0] ?? null
}

export function pathFromRoot(tree: StudyTree, id: string): string[] {
  const path: string[] = []
  let current: StudyNode | undefined = tree.nodes[id]
  while (current) {
    path.push(current.id)
    current = current.parentId ? tree.nodes[current.parentId] : undefined
  }
  return path.reverse()
}

export type AddMoveInput = {
  san: string
  from: Square
  to: Square
  fen: string
  comment?: string
  arrows?: ArrowMark[]
  marks?: SquareMark[]
  notes?: SquareNote[]
}

export function addMove(tree: StudyTree, parentId: string, move: AddMoveInput): { tree: StudyTree; nodeId: string } {
  const parent = nodeAt(tree, parentId)
  const existing = parent.childIds
    .map((id) => nodeAt(tree, id))
    .find((child) => child.san === move.san)
  if (existing) return { tree, nodeId: existing.id }

  const isMainline = parent.isMainline && !parent.childIds.some((id) => nodeAt(tree, id).isMainline)
  const created = emptyNode({
    parentId,
    san: move.san,
    from: move.from,
    to: move.to,
    fen: move.fen,
    isMainline,
    comment: move.comment ?? '',
    arrows: move.arrows ?? [],
    marks: move.marks ?? [],
    notes: move.notes ?? [],
  })
  return {
    nodeId: created.id,
    tree: {
      ...tree,
      nodes: {
        ...tree.nodes,
        [created.id]: created,
        [parentId]: { ...parent, childIds: [...parent.childIds, created.id] },
      },
    },
  }
}

export function playSan(tree: StudyTree, parentId: string, san: string): { tree: StudyTree; nodeId: string } | null {
  const parent = nodeAt(tree, parentId)
  const game = new Chess(parent.fen)
  let played
  try {
    played = game.move(san)
  } catch {
    return null
  }
  if (!played) return null
  return addMove(tree, parentId, {
    san: played.san,
    from: played.from as Square,
    to: played.to as Square,
    fen: game.fen(),
  })
}

export function updateNode(tree: StudyTree, id: string, patch: Partial<Pick<StudyNode, 'comment' | 'arrows' | 'marks' | 'notes'>>): StudyTree {
  const node = nodeAt(tree, id)
  return { ...tree, nodes: { ...tree.nodes, [id]: { ...node, ...patch } } }
}

export function mainlineSans(tree: StudyTree): string[] {
  const sans: string[] = []
  let current = nodeAt(tree, tree.rootId)
  for (;;) {
    const next = mainlineChild(tree, current.id)
    if (!next?.san) break
    sans.push(next.san)
    current = next
  }
  return sans
}

export function rekeyTree(tree: StudyTree): StudyTree {
  const map = new Map(Object.keys(tree.nodes).map((id) => [id, createId('node')]))
  const nodes: StudyTree['nodes'] = {}
  for (const node of Object.values(tree.nodes)) {
    const id = map.get(node.id) ?? node.id
    nodes[id] = {
      ...node,
      id,
      parentId: node.parentId ? map.get(node.parentId) ?? null : null,
      childIds: node.childIds.map((childId) => map.get(childId) ?? childId),
    }
  }
  return { ...tree, id: createId('study'), rootId: map.get(tree.rootId) ?? tree.rootId, nodes }
}

export function treeToRows(tree: StudyTree, lessonId: string) {
  return Object.values(tree.nodes).map((node) => ({
    id: node.id,
    lessonId,
    parentId: node.parentId,
    san: node.san,
    fromSquare: node.from,
    toSquare: node.to,
    fen: node.fen,
    isMainline: node.isMainline,
    comment: node.comment,
    arrows: node.arrows,
    marks: node.marks,
    notes: node.notes,
    sortOrder: node.parentId ? nodeAt(tree, node.parentId).childIds.indexOf(node.id) : 0,
  }))
}

export type StoredNodeRow = {
  id: string
  parentId: string | null
  san: string | null
  fromSquare: string | null
  toSquare: string | null
  fen: string
  isMainline: boolean
  comment: string
  arrows: ArrowMark[]
  marks: SquareMark[]
  notes: SquareNote[]
  sortOrder: number
}

export function rowsToTree(rows: StoredNodeRow[], title: string, subtitle = ''): StudyTree {
  const nodes: Record<string, StudyNode> = {}
  for (const row of rows) {
    nodes[row.id] = {
      id: row.id,
      parentId: row.parentId,
      san: row.san,
      from: (row.fromSquare as Square | null) ?? null,
      to: (row.toSquare as Square | null) ?? null,
      fen: row.fen,
      isMainline: row.isMainline,
      comment: row.comment,
      arrows: row.arrows ?? [],
      marks: row.marks ?? [],
      notes: row.notes ?? [],
      childIds: [],
    }
  }
  const children = new Map<string, StoredNodeRow[]>()
  let rootId = ''
  for (const row of rows) {
    if (!row.parentId) rootId = row.id
    else {
      const list = children.get(row.parentId) ?? []
      list.push(row)
      children.set(row.parentId, list)
    }
  }
  for (const [parentId, list] of children) {
    list.sort((a, b) => a.sortOrder - b.sortOrder)
    const parent = nodes[parentId]
    if (parent) parent.childIds = list.map((row) => row.id)
  }
  if (!rootId) throw new Error('Study has no root node.')
  return { id: createId('study'), title, subtitle, rootId, nodes }
}
