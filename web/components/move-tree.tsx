'use client'

import type { Session, StudyNode } from '@atelier/chess'
import { currentNode, goTo, pathFromRoot, visibleLine } from '@atelier/chess'

export function MoveTree({
  session,
  onGoTo,
}: {
  session: Session
  onGoTo: (nodeId: string) => void
}) {
  const active = currentNode(session)
  const line = visibleLine(session)
  const root = session.tree.nodes[session.tree.rootId]

  return (
    <div className="move-tree" aria-label="Annotated move list">
      <div className="history-heading"><span>MOVES</span><span>{line.length} PLY</span></div>
      {root?.comment ? <p className="move-tree-comment root-comment">{root.comment}</p> : null}
      <div className="move-tree-body">
        {line.length === 0 ? <p className="move-empty">Your moves will appear here.</p> : null}
        {groupPairs(line).map((pair) => (
          <div className="move-pair" key={pair.white?.id ?? pair.black?.id}>
            <span className="move-number">{pair.number}.</span>
            {pair.white ? <MoveButton node={pair.white} activeId={active.id} onGoTo={onGoTo} /> : <span className="move-placeholder">…</span>}
            {pair.black ? <MoveButton node={pair.black} activeId={active.id} onGoTo={onGoTo} /> : null}
            {pair.white && session.tree.nodes[pair.white.id]?.childIds.length > 1 ? (
              <VariationStrip
                parent={pair.white}
                session={session}
                activeId={active.id}
                onGoTo={onGoTo}
              />
            ) : null}
            {pair.black && session.tree.nodes[pair.black.id]?.childIds.length > 1 ? (
              <VariationStrip
                parent={pair.black}
                session={session}
                activeId={active.id}
                onGoTo={onGoTo}
              />
            ) : null}
          </div>
        ))}
      </div>
      {(active.comment || active.notes.length > 0 || active.arrows.length > 0 || active.marks.length > 0) && (
        <div className="annotation-sync" aria-live="polite">
          <span className="eyebrow">AT THIS POSITION</span>
          {active.comment ? <p>{active.comment}</p> : null}
          {active.notes.map((note) => <p key={`${note.square}-${note.text}`}>{note.square ? `${note.square}: ` : ''}{note.text}</p>)}
          <div className="annotation-chips">
            {active.arrows.map((arrow) => <span key={`${arrow.from}${arrow.to}`} className={`chip chip-${arrow.color}`}>↗ {arrow.from}–{arrow.to}</span>)}
            {active.marks.map((mark) => <span key={`${mark.square}${mark.symbol}`} className={`chip chip-${mark.color}`}>{mark.symbol === 'circle' ? '○' : mark.symbol === 'good' ? '!' : mark.symbol === 'question' ? '?' : '×'} {mark.square}</span>)}
          </div>
        </div>
      )}
    </div>
  )
}

function MoveButton({ node, activeId, onGoTo }: { node: StudyNode; activeId: string; onGoTo: (id: string) => void }) {
  return (
    <button
      type="button"
      className={`move-san${node.id === activeId ? ' current' : ''}${node.comment || node.arrows.length || node.marks.length ? ' annotated' : ''}`}
      onClick={() => onGoTo(node.id)}
      aria-current={node.id === activeId ? 'step' : undefined}
    >
      {node.san}
      {(node.comment || node.arrows.length || node.marks.length) ? <i className="note-dot" aria-hidden="true" /> : null}
    </button>
  )
}

function VariationStrip({
  parent,
  session,
  activeId,
  onGoTo,
}: {
  parent: StudyNode
  session: Session
  activeId: string
  onGoTo: (id: string) => void
}) {
  const children = parent.childIds
    .map((id) => session.tree.nodes[id])
    .filter((node): node is StudyNode => Boolean(node))
    .filter((node) => !node.isMainline)
  if (!children.length) return null
  return (
    <div className="variation-strip">
      {children.map((node) => {
        const onPath = pathFromRoot(session.tree, activeId).includes(node.id)
        return (
          <button key={node.id} type="button" className={onPath ? 'current' : ''} onClick={() => onGoTo(node.id)}>
            ({node.san})
          </button>
        )
      })}
    </div>
  )
}

function groupPairs(line: StudyNode[]) {
  const pairs: { number: number; white?: StudyNode; black?: StudyNode }[] = []
  for (let index = 0; index < line.length; index += 2) {
    pairs.push({
      number: Math.floor(index / 2) + 1,
      white: line[index],
      black: line[index + 1],
    })
  }
  return pairs
}

export function applyGoTo(session: Session, nodeId: string): Session {
  return goTo(session, nodeId)
}
