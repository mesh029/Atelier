import { createTree, playSan, updateNode } from './tree'
import { confirmTactic } from './puzzles'
import type { LessonSummary, PuzzleSpec, StudyTree } from './types'

export type BuiltinLesson = {
  summary: LessonSummary
  tree: StudyTree
  puzzle: PuzzleSpec | null
}

function line(title: string, subtitle: string, moves: { san: string; comment?: string }[], fen?: string): StudyTree {
  let tree = createTree(title, subtitle, fen)
  let nodeId = tree.rootId
  for (const move of moves) {
    const played = playSan(tree, nodeId, move.san)
    if (!played) throw new Error(`Illegal builtin move ${move.san}`)
    tree = played.tree
    if (move.comment) tree = updateNode(tree, played.nodeId, { comment: move.comment })
    nodeId = played.nodeId
  }
  return tree
}

const forkFen = '6k1/8/8/8/3n4/8/3Q4/4K3 b - - 0 1'

export const builtinLessons: BuiltinLesson[] = [
  {
    summary: {
      id: 'italian-game',
      title: 'The Italian Game',
      subtitle: 'OPENING · CHAPTER 01',
      copy: 'The Italian Game begins with 1. e4 e5 2. Nf3 Nc6 3. Bc4. White develops quickly, aims at the sensitive f7-square, and keeps the center open for active pieces.',
      takeaway: 'Develop with tempo, then castle before starting an attack.',
      origin: 'builtin',
    },
    tree: line('The Italian Game', 'OPENING · CHAPTER 01', [
      { san: 'e4', comment: 'White claims central space and opens a path for the queen and light-squared bishop.' },
      { san: 'e5', comment: 'Black answers in the center. Both sides now have a stake in d4 and d5.' },
      { san: 'Nf3', comment: 'The knight develops toward the center and attacks e5.' },
      { san: 'Nc6', comment: 'Black defends the e5-pawn and develops a piece.' },
      { san: 'Bc4', comment: 'The bishop eyes f7. This is the move that gives the opening its name.' },
    ]),
    puzzle: null,
  },
  {
    summary: {
      id: 'opening-principles',
      title: 'Opening principles',
      subtitle: 'FOUNDATIONS · CHAPTER 02',
      copy: 'Good openings make the next move easier. Occupy the center with pawns, bring knights and bishops into play, and avoid moving the same piece twice without a reason.',
      takeaway: 'Let each move develop a piece or improve the center.',
      origin: 'builtin',
    },
    tree: line('Opening principles', 'FOUNDATIONS · CHAPTER 02', [
      { san: 'e4', comment: 'One pawn move should fight for the center. e4 does that and frees a bishop.' },
      { san: 'e5' },
      { san: 'Nf3', comment: 'Knights belong on c3, f3, c6, and f6 before the heavy pieces join in.' },
      { san: 'Nc6' },
      { san: 'Bb5', comment: 'A different third move, the same principle: develop a piece and put pressure on the center.' },
    ]),
    puzzle: null,
  },
  {
    summary: {
      id: 'knight-fork',
      title: 'Spot the fork',
      subtitle: 'TACTICS · CHAPTER 03',
      copy: 'A fork attacks two targets at once. Knights are especially good at forks because their jump cannot be blocked. Before every move, look for checks, captures, and threats.',
      takeaway: 'Name both targets before you play the fork.',
      origin: 'builtin',
    },
    tree: line('Spot the fork', 'TACTICS · CHAPTER 03', [
      { san: 'Nf3+', comment: 'The knight on f3 checks the king on e1 and also attacks the queen on d2. That is the fork.' },
    ], forkFen),
    puzzle: confirmTactic(forkFen, 'Nf3+')
      ? {
          id: 'knight-fork-exercise',
          fen: forkFen,
          prompt: 'Black to move. Find the knight fork.',
          solution: ['Nf3+'],
          origin: 'authored',
        }
      : null,
  },
]

export function builtinById(id: string): BuiltinLesson | null {
  return builtinLessons.find((lesson) => lesson.summary.id === id) ?? null
}
