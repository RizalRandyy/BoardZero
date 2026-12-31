import { beforeEach, describe, expect, it } from 'vitest'
import { createGame, getNode, positionKey, ROOT_ID } from '../chess/game.ts'
import { playLine } from '../chess/notation.ts'
import { parsePgn, toPgn } from '../chess/pgn.ts'
import { boardFen, canGoBack, canGoForward, nextNodeId, useGame } from './game.ts'

const state = () => useGame.getState()
const san = () => getNode(state().game, state().currentId).move?.san ?? 'start'
const play = (...moves: string[]) => {
  for (const move of moves) expect(state().play({ from: move.slice(0, 2), to: move.slice(2, 4) })).toBe(true)
}

beforeEach(() => useGame.setState(useGame.getInitialState(), true))

describe('game store', () => {
  it('rejects illegal moves without changing anything', () => {
    const before = state()
    expect(state().play({ from: 'e2', to: 'e5' })).toBe(false)
    expect(state()).toBe(before)
  })

  it('navigates and stops at both ends', () => {
    play('e2e4', 'e7e5', 'g1f3')
    state().next()
    expect(san()).toBe('Nf3')
    state().first()
    state().previous()
    expect(san()).toBe('start')
    state().next()
    expect(san()).toBe('e4')
    state().last()
    expect(san()).toBe('Nf3')
  })

  it('turns a different move into a variation and keeps the original line', () => {
    play('e2e4', 'e7e5')
    state().previous()
    play('c7c5', 'g1f3')
    const e4 = getNode(state().game, getNode(state().game, ROOT_ID).children[0]!)
    expect(e4.children.map((id) => getNode(state().game, id).move?.san)).toEqual(['e5', 'c5'])
    state().first()
    state().next()
    state().next()
    expect(san()).toBe('c5')
    state().goTo(e4.children[0]!)
    state().previous()
    state().next()
    expect(san()).toBe('e5')
  })

  it('follows an existing move instead of duplicating it', () => {
    play('e2e4', 'e7e5')
    const { game, past } = state()
    state().first()
    play('e2e4')
    expect(state().game).toBe(game)
    expect(state().past).toBe(past)
    expect(nextNodeId(state())).not.toBeNull()
  })

  it('undoes and redoes moves, and a new move clears redo', () => {
    play('e2e4', 'e7e5')
    state().undo()
    expect(san()).toBe('e4')
    state().redo()
    expect(san()).toBe('e5')
    state().undo()
    play('c7c5')
    expect(state().future).toEqual([])
    state().undo()
    state().undo()
    state().undo()
    expect(san()).toBe('start')
  })

  it('can undo a reset or an import', () => {
    play('e2e4')
    state().open(parsePgn('1. d4 d5 *').game)
    state().reset()
    expect(nextNodeId(state())).toBeNull()
    state().undo()
    state().last()
    expect(san()).toBe('d5')
    state().undo()
    expect(san()).toBe('e4')
  })

  it('reset keeps a custom starting position', () => {
    const fen = '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1'
    state().open(createGame(fen))
    play('e2e4')
    state().reset()
    expect(getNode(state().game, ROOT_ID).fen).toBe(fen)
  })
})

const moveText = () => toPgn(state().game).split('\n\n')[1]!.trim()
const openPgn = (pgn: string) => state().open(parsePgn(pgn).game)
/** Selects the first node with this SAN. */
const select = (name: string) =>
  state().goTo(Object.values(state().game.nodes).find((node) => node.move?.san === name)!.id)

describe('editing variations', () => {
  it('promotes a nested variation and keeps the old lines', () => {
    openPgn('1. e4 e5 (1... c5 2. Nf3 (2. c3 d5) 2... d6) 2. Nc3 *')
    select('d5')
    state().promoteCurrent()
    expect(moveText()).toBe('1. e4 c5 (1... e5 2. Nc3) 2. c3 (2. Nf3 d6) 2... d5 *')
    expect(san()).toBe('d5')
    state().undo()
    expect(moveText()).toContain('1. e4 e5 (1... c5')
  })

  it('deletes a move with everything after it', () => {
    openPgn('1. e4 e5 (1... c5 2. Nf3) 2. Nc3 Nf6 *')
    const size = Object.keys(state().game.nodes).length
    select('c5')
    state().deleteCurrent()
    expect(moveText()).toBe('1. e4 e5 2. Nc3 Nf6 *')
    expect(san()).toBe('e4')
    expect(Object.keys(state().game.nodes)).toHaveLength(size - 2)
    state().last()
    expect(san()).toBe('Nf6')
    state().first()
    const before = state().game
    state().deleteCurrent()
    expect(state().game).toBe(before)
  })

  it('returns to the move where the variation left the main line', () => {
    openPgn('1. e4 e5 (1... c5 2. Nf3 d6) 2. Nc3 *')
    select('d6')
    state().returnToMainLine()
    expect(san()).toBe('e4')
    state().last()
    expect(san()).toBe('Nc3')
  })

  it('edits comments and glyphs without losing clock times or other glyphs', () => {
    openPgn('1. e4 $14 { [%clk 0:05:00] old } *')
    select('e4')
    const id = state().currentId
    state().setComment(id, ' new   text ')
    state().toggleGlyph(id, 1)
    state().toggleGlyph(id, 4)
    expect(moveText()).toBe('1. e4 $4 $14 { [%clk 0:05:00] new text } *')
    state().toggleGlyph(id, 4)
    const { past } = state()
    state().setComment(id, 'new text')
    expect(state().past).toBe(past)
    expect(moveText()).toBe('1. e4 $14 { [%clk 0:05:00] new text } *')
  })
})

describe('previewing an engine line', () => {
  const preview = (moves: string[], index: number) => state().startPreview(playLine(boardFen(state()), moves), index)

  it('steps through the line without touching the game', () => {
    play('e2e4')
    const { game, currentId } = state()
    preview(['c7c5', 'g1f3'], 1)
    expect(boardFen(state())).toContain('2p5/4P3')
    state().next()
    state().next()
    expect(canGoForward(state())).toBe(false)
    state().first()
    expect(canGoBack(state())).toBe(false)
    expect(boardFen(state())).toBe(getNode(game, currentId).fen)
    expect(state().play({ from: 'e7', to: 'e5' })).toBe(false)
    state().endPreview()
    expect(state()).toMatchObject({ game, currentId })
  })

  it('adopts the line as a variation, reusing moves that already exist', () => {
    openPgn('1. e4 e5 2. Nf3 *')
    select('e4')
    preview(['e7e5', 'b1c3', 'g8f6'], 2)
    state().adoptPreview()
    expect(moveText()).toBe('1. e4 e5 2. Nf3 (2. Nc3 Nf6) *')
    expect(san()).toBe('Nc3')
    expect(state().preview).toBeNull()
    state().last()
    expect(san()).toBe('Nf6')
    state().undo()
    expect(moveText()).toBe('1. e4 e5 2. Nf3 *')
  })

  it('ends when the game moves on', () => {
    play('e2e4', 'e7e5')
    preview(['g1f3'], 1)
    state().goTo(ROOT_ID)
    expect(state().preview).toBeNull()
  })
})

it('gives transposed positions different keys, so repetitions are not mixed up', () => {
  openPgn('1. Nf3 Nf6 2. Ng1 Ng8 *')
  expect(positionKey(state().game, endId())).not.toBe(positionKey(state().game, ROOT_ID))
  function endId() {
    return state().tipId
  }
})

describe('game details', () => {
  it('sets, keeps and removes headers as one undo step', () => {
    openPgn('[White "Ann"]\n[Round "3"]\n\n1. e4 *')
    const { past, origin } = state()
    state().setHeaders({ White: 'Ann' })
    expect(state().past).toBe(past)
    state().setHeaders({ White: '', Black: 'Ben' })
    expect(state().game.headers).toMatchObject({ Black: 'Ben', Round: '3' })
    expect(state().game.headers.White).toBeUndefined()
    expect(state().origin).toBe(origin)
    state().undo()
    expect(state().game.headers.White).toBe('Ann')
  })
})
