import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { builtinById } from './builtin'
import { proposeChapters, findFen } from './chapters'
import { treeFromMoveText } from './notation'
import { treeFromPgn } from './pgn'
import { confirmTactic, gradeMove, practicalFromEngine, tacticFromEngine } from './puzzles'
import { back, createSession, currentNode, forward, goTo, playUserMove, toMainline, variationsAt } from './session'
import { mainlineSans } from './tree'

const sample = `[Event "Havana"]
[White "Corzo"]
[Black "Capablanca"]
[StudyName "Corzo–Capablanca"]

1. e4 e5 2. Nc3 Nc6 { [%cal Gf2f3] } 3. f4 exf4 *`

describe('variation tree', () => {
  it('keeps a side line and can return to the move before it', () => {
    const tree = treeFromMoveText('1. e4 e5 (1... c5 2. Nf3) 2. Nf3 Nc6')
    expect(tree).not.toBeNull()
    expect(mainlineSans(tree!)).toEqual(['e4', 'e5', 'Nf3', 'Nc6'])
    let session = createSession(tree!)
    session = forward(session)
    expect(currentNode(session).san).toBe('e4')
    const forks = variationsAt(session).map((node) => node.san)
    expect(forks).toEqual(['e5', 'c5'])
    const side = variationsAt(session).find((node) => node.san === 'c5')
    expect(side).toBeTruthy()
    session = goTo(session, side!.id)
    expect(currentNode(session).isMainline).toBe(false)
    session = toMainline(session)
    expect(currentNode(session).san).toBe('e4')
  })

  it('does not drop the main line when a new move is tried', () => {
    const tree = treeFromMoveText('1. e4 e5 2. Nf3')
    let session = createSession(tree!)
    session = forward(session)
    session = back(session)
    const branched = playUserMove(session, 'd2', 'd4')
    expect(branched).not.toBeNull()
    expect(mainlineSans(branched!.tree)).toEqual(['e4', 'e5', 'Nf3'])
    expect(currentNode(branched!).san).toBe('d4')
  })
})

describe('pgn annotations', () => {
  it('reads arrows onto the position after the commented move', () => {
    const tree = treeFromPgn(sample)
    expect(tree.title).toContain('Capablanca')
    const session = createSession(tree)
    let cursor = session
    const comments = []
    while (currentNode(cursor).childIds.length) {
      cursor = forward(cursor)
      if (currentNode(cursor).arrows.length) comments.push(currentNode(cursor))
    }
    expect(comments[0]?.arrows).toEqual([{ from: 'f2', to: 'f3', color: 'gold' }])
    expect(mainlineSans(tree)).toEqual(['e4', 'e5', 'Nc3', 'Nc6', 'f4', 'exf4'])
  })

  it('rejects a move that is not legal', () => {
    expect(treeFromMoveText('1. e4 e5 2. Nf3')).not.toBeNull()
    expect(mainlineSans(treeFromMoveText('1. e4 e5 2. Nf3 e4')!)).toEqual(['e4', 'e5', 'Nf3'])
    expect(treeFromMoveText('White has a pleasant position with no moves written here.')).toBeNull()
  })
})

describe('chapters and puzzles', () => {
  it('splits a book on chapter headings and finds a printed FEN', () => {
    const chapters = proposeChapters([
      { pageNumber: 1, text: 'Contents' },
      { pageNumber: 2, text: 'Chapter 1\nThe Italian Game\n1. e4 e5' },
      { pageNumber: 5, text: 'Chapter 2: King safety' },
    ])
    expect(chapters.map((chapter) => chapter.title)).toEqual(['The Italian Game', 'King safety'])
    expect(chapters[0]).toMatchObject({ startPage: 2, endPage: 4 })
    const fen = '6k1/8/8/8/3n4/8/3Q4/4K3 b - - 0 1'
    expect(findFen(`Diagram\n${fen}\nBlack to move`)).toBe(new Chess(fen).fen())
  })

  it('grades only the authored fork and ignores an illegal claim', () => {
    const lesson = builtinById('knight-fork')
    expect(lesson?.puzzle).not.toBeNull()
    const puzzle = lesson!.puzzle!
    expect(confirmTactic(puzzle.fen, puzzle.solution[0])).toBe(true)
    expect(gradeMove(puzzle.fen, 'Nf3+', puzzle.solution)).toBe('correct')
    expect(gradeMove(puzzle.fen, 'Nb3', puzzle.solution)).toBe('incorrect')
    expect(gradeMove(puzzle.fen, 'Qh5', puzzle.solution)).toBe('illegal')
    expect(tacticFromEngine(puzzle.fen, { bestSan: 'Nf3+', whiteCp: -300, mate: null, source: 'stockfish' })?.san).toBe('Nf3+')
    expect(tacticFromEngine(puzzle.fen, { bestSan: 'Nb3', whiteCp: 0, mate: null, source: 'stockfish' })).toBeNull()
  })

  it('accepts a legal engine best move as a practical plan solution', () => {
    const fen = 'rnbqkb1r/pppppppp/5n2/8/5P2/8/PPPPP1PP/RNBQKBNR w KQkq - 1 2'
    expect(practicalFromEngine(fen, { bestSan: 'Nf3', whiteCp: 20, mate: null, source: 'lichess' })?.san).toBe('Nf3')
    expect(practicalFromEngine(fen, { bestSan: 'Qxh5', whiteCp: 0, mate: null, source: 'lichess' })).toBeNull()
  })
})
