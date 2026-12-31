import { describe, expect, it } from 'vitest'
import { bookLength, isBookPosition } from '../chess/openings.ts'
import { exchangeGain, findSacrifice, hangingPieces } from '../chess/exchange.ts'
import { endOfLine, pathTo } from '../chess/game.ts'
import { parsePgn } from '../chess/pgn.ts'
import { positionStatus, tryMove } from '../chess/position.ts'
import type { Score } from '../engine/score.ts'
import { explain } from './explain.ts'
import { keyMoments, moveAccuracy, reviewMove, summarize, type MoveReview } from './review.ts'

const cp = (value: number): Score => ({ type: 'cp', value })
const mate = (value: number): Score => ({ type: 'mate', value })
type Line = [string, Score]
const evaluated = (lines: Line[]) => ({ lines: lines.map(([pv, score]) => ({ pv: pv.split(' '), score, depth: 15 })) })

/** Reviews the last move of a game, given engine lines before and after it. */
function review(pgn: string, before: Line[], after: Line[] | null, inBook = false): MoveReview {
  const { game } = parsePgn(pgn)
  const path = pathTo(game, endOfLine(game, 0))
  const { result } = positionStatus(path.map((node) => node.fen))
  return reviewMove(path.at(-2)!, path.at(-1)!, evaluated(before), after && evaluated(after), result, inBook)!
}
const at = (fen: string, moves: string) => `[SetUp "1"]\n[FEN "${fen}"]\n\n${moves} *`

describe('exchanges', () => {
  it('counts all captures on a square', () => {
    // Knight takes a pawn that another pawn protects.
    expect(exchangeGain('4k3/8/3p4/4p3/8/5N2/8/4K3 w - - 0 1', { from: 'f3', to: 'e5' })).toBe(-2)
    expect(exchangeGain('4k3/8/8/4p3/8/5N2/8/4K3 w - - 0 1', { from: 'f3', to: 'e5' })).toBe(1)
    // The king may only recapture an unprotected piece.
    expect(exchangeGain('4k3/4r3/8/8/8/8/4R3/4RK2 w - - 0 1', { from: 'e2', to: 'e7' })).toBe(5)
  })

  it('lists only pieces that can be won', () => {
    const hanging = hangingPieces('4k3/8/8/1n3p2/8/3B1Q2/8/4K3 w - - 0 1')
    expect([...hanging]).toEqual([
      ['b5', { piece: 'n', gain: 3 }],
      ['f5', { piece: 'p', gain: 1 }],
    ])
  })

  it('tells sacrifices from trades and from pieces that were already lost', () => {
    const legal = '4k3/5ppp/8/8/8/3B4/8/4K2R w - - 0 1'
    expect(findSacrifice(legal, tryMove(legal, 'Bxh7')!, 2)).toBeNull()
    const defended = '5k2/5ppr/7p/8/8/3B4/8/4K2R w - - 0 1'
    expect(findSacrifice(defended, tryMove(defended, 'Bxh7')!, 2)).toBeNull()
    const offer = '6k1/5ppp/8/8/8/8/8/3QK3 w - - 0 1'
    expect(findSacrifice(offer, tryMove(offer, 'Qd8#')!, 2)).toBeNull()
    const queen = '1r4k1/5ppp/8/8/8/8/8/3QK2R w - - 0 1'
    expect(findSacrifice(queen, tryMove(queen, 'Qd8+')!, 2)).toMatchObject({ piece: 'q', square: 'd8', gain: 9 })
    // The knight on a4 was attacked before White moved the king.
    const lost = '4k3/8/8/1p6/N7/8/8/4K3 w - - 0 1'
    expect(findSacrifice(lost, tryMove(lost, 'Kd2')!, 2)).toBeNull()
  })
})

describe('opening book', () => {
  const fens = (pgn: string) => {
    const { game } = parsePgn(pgn)
    return pathTo(game, endOfLine(game, 0)).map((node) => node.fen)
  }

  it('follows named openings until the first other move', () => {
    expect(bookLength(fens('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 *'))).toBe(6)
    expect(bookLength(fens('1. e4 e5 2. Nf3 Nc6 3. Rg1 Nf6 *'))).toBe(4)
    expect(bookLength(fens('*'))).toBe(0)
    expect(bookLength(fens(at('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1', '1. e4')))).toBe(0)
  })

  it('recognizes transpositions', () => {
    const [a, b] = ['1. d4 Nf6 2. c4 e6 *', '1. c4 e6 2. d4 Nf6 *'].map((pgn) => fens(pgn).at(-1)!)
    expect(isBookPosition(a!)).toBe(true)
    expect(isBookPosition(b!)).toBe(true)
  })
})

describe('reviewMove', () => {
  const START: Line[] = [['e2e4 e7e5', cp(30)], ['d2d4', cp(25)]]

  it.each([
    [30, 'best', 'e4'],
    [20, 'excellent', 'Nf3'],
    [-10, 'good', 'Nf3'],
    [-50, 'inaccuracy', 'g4'],
    [-100, 'mistake', 'g4'],
    [-200, 'blunder', 'g4'],
  ])('rates a drop from +0.30 to %i as %s', (after, category, san) => {
    expect(review(`1. ${san} *`, START, [['e7e5', cp(after)]]).category).toBe(category)
  })

  it('judges Black from Black’s side', () => {
    const before: Line[] = [['e7e5', cp(30)], ['c7c5', cp(35)]]
    const bad = review('1. e4 g5 *', before, [['d2d4', cp(250)]])
    expect(bad).toMatchObject({ color: 'b', category: 'blunder' })
    expect(bad.before).toBeLessThan(0.5)
    expect(bad.after).toBeLessThan(bad.before)
    expect(review('1. e4 c5 *', before, [['g1f3', cp(-100)]]).loss).toBe(0)
  })

  it('never charges the engine’s own choice, whatever the next search says', () => {
    expect(review('1. e4 *', START, [['e7e5', cp(-80)]])).toMatchObject({ loss: 0, category: 'best', isBest: true })
  })

  it('marks book moves, unless they lose too much', () => {
    expect(review('1. e4 *', START, [['e7e5', cp(30)]], true).category).toBe('book')
    const doubtful = review('1. g4 *', START, [['d7d5', cp(-50)]], true)
    expect(doubtful.category).toBe('book')
    expect(doubtful.loss).toBeGreaterThan(0.05)
    expect(summarize([doubtful], 'w').accuracy).toBeLessThan(80)
    expect(review('1. g4 *', START, [['d7d5', cp(-150)]], true).category).toBe('blunder')
  })

  it('compares mates and swings from the side of the player who moved', () => {
    const fen = '4k2r/3q4/8/8/8/8/8/4K3 b - - 0 1'
    // Black keeps a mate, although every score is negative for White.
    const kept = review(at(fen, '1... Rg8'), [['h8h1', mate(-3)], ['h8g8', mate(-5)]], [['e1f2', mate(-5)]])
    expect(kept).toMatchObject({ before: 1, after: 1, loss: 0, category: 'excellent' })
    // Black throws the win away and is now lost.
    const lost = review(at(fen, '1... Rg8'), [['h8h1', mate(-3)], ['h8g8', cp(-700)]], [['e1f2', mate(4)]])
    expect(lost).toMatchObject({ before: 1, after: 0, loss: 1, category: 'blunder' })
    expect(explain(lost).join(' ')).toContain('Black had a forced mate in 3')
    expect(explain(lost).join(' ')).toContain('White now has a forced mate in 4')
    // Staying lost costs nothing: White had no better.
    const hopeless = review(at(fen.replace(' b ', ' w '), '1. Kf1'), [['e1f2', mate(-4)], ['e1f1', mate(-3)]], [['h8h1', mate(-2)]])
    expect(hopeless).toMatchObject({ loss: 0, category: 'excellent' })
  })

  it('separates missed wins from blunders and from slower wins', () => {
    const fen = '3k4/8/8/8/8/8/4Q3/4K2R w - - 0 1'
    const before: Line[] = [['e2e7', mate(5)], ['h1h8', cp(900)]]
    expect(review(at(fen, '1. Rg1'), before, [['d8d7', cp(20)]]).category).toBe('missedWin')
    expect(review(at(fen, '1. Rg1'), before, [['d8d7', cp(-300)]]).category).toBe('blunder')
    const slower = review(at(fen, '1. Rg1'), before, [['d8d7', cp(950)]])
    expect(slower.category).toBe('good')
    expect(explain(slower).join(' ')).toContain('White had a forced mate in 5')
  })

  it('counts checkmate as best and a stalemate as the draw it is', () => {
    const mated = review('1. f3 e5 2. g4 Qh4# 0-1', [['d8h4', mate(-1)], ['d7d5', cp(-150)]], null)
    expect(mated).toMatchObject({ category: 'best', result: '0-1', loss: 0 })
    const stale = review(at('7k/8/6K1/8/8/8/5Q2/8 w - - 0 1', '1. Qf7'), [['f2f8', mate(1)], ['f2b2', mate(1)]], null)
    expect(stale).toMatchObject({ category: 'missedWin', result: '1/2-1/2', after: 0.5 })
    expect(explain(stale)[0]).toContain('ends the game in a draw')
  })

  it('marks forced moves and leaves them out of the accuracy', () => {
    const forced = review(at('7k/8/8/8/8/8/r7/2r4K w - - 0 1', '1. Kg1').replace('2r4K', '6rK'), [['h1g1', cp(-600)]], [['a2a1', cp(-900)]])
    expect(forced.category).toBe('forced')
    expect(summarize([forced], 'w')).toMatchObject({ accuracy: null, counts: { forced: 1 } })
  })

  it('calls the only good move great, but not a recapture', () => {
    const only: Line[] = [['f3e5', cp(0)], ['b1c3', cp(-200)]]
    expect(review('1. e4 e5 2. Nf3 a6 3. Nxe5 *', only, [['d8e7', cp(0)]]).category).toBe('great')
    const close: Line[] = [['f3e5', cp(0)], ['b1c3', cp(-20)]]
    expect(review('1. e4 e5 2. Nf3 a6 3. Nxe5 *', close, [['d8e7', cp(0)]]).category).toBe('best')
    const recapture: Line[] = [['d8d5', cp(50)], ['g8f6', cp(300)]]
    expect(review('1. e4 d5 2. exd5 Qxd5 *', recapture, [['b1c3', cp(50)]]).category).toBe('best')
  })

  it('calls a sound sacrifice brilliant, and an unsound one what it costs', () => {
    const moves = '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 *'
    const before: Line[] = [['d1d7 d8d7', cp(700)], ['b5d7', cp(500)]]
    const sound = review(moves, before, [['d8d7', cp(710)]])
    expect(sound).toMatchObject({ category: 'brilliant', sacrifice: { piece: 'r', square: 'd7' } })
    expect(explain(sound)[0]).toContain('It offers the rook on d7')
    expect(review(moves, [['b5d7', cp(700)], ['d1d7', cp(0)]], [['d8d7', cp(0)]]).category).toBe('missedWin')
  })

  it('returns nothing while an evaluation is missing', () => {
    const { game } = parsePgn('1. e4 *')
    const [root, node] = pathTo(game, endOfLine(game, 0))
    expect(reviewMove(root!, node!, evaluated(START), null, null)).toBeNull()
    expect(reviewMove(root!, node!, evaluated([]), evaluated(START), null)).toBeNull()
  })
})

describe('explanations and summary', () => {
  it('names the better move, the punishment and the numbers', () => {
    const blunder = review(
      '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. d3 Nxe4 *',
      [['f8c5', cp(20)], ['f8e7', cp(25)]],
      [['d3e4 d7d6', cp(350)]],
    )
    const text = explain(blunder).join(' ')
    expect(text).toContain('Black’s winning chances go from 48% to 22% (+0.20 to +3.50).')
    expect(text).toContain('It allows dxe4, which wins the knight on e4.')
    expect(text).toContain('Bc5 was better (+0.20).')
  })

  it('reports a mate that was allowed', () => {
    const allowed = review('1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 *', [['d8e7', cp(-28)], ['g7g6', cp(-20)]], [['h5f7', mate(1)]])
    expect(explain(allowed).join(' ')).toContain('White now has a forced mate in 1, starting with Qxf7#.')
  })

  it('averages accuracy per side and picks the key moments', () => {
    const good = review('1. e4 *', [['e2e4', cp(30)], ['d2d4', cp(20)]], [['e7e5', cp(30)]])
    const bad = review('1. g4 *', [['e2e4', cp(30)], ['d2d4', cp(20)]], [['d7d5', cp(-200)]])
    expect(summarize([good, bad], 'w').accuracy).toBeCloseTo((100 + moveAccuracy(bad.loss)) / 2)
    expect(summarize([good, bad], 'b').accuracy).toBeNull()
    expect(keyMoments([good, bad])).toEqual([bad])
    expect([0, 0.05, 0.1, 0.3].map((loss) => Math.round(moveAccuracy(loss)))).toEqual([100, 80, 63, 26])
  })
})
