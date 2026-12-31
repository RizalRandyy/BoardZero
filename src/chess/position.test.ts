import { DEFAULT_POSITION } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { destinations, legalMoves, parseFen, positionStatus, tryMove } from './position.ts'

const play = (moves: string, from = DEFAULT_POSITION) => {
  const line = [from]
  for (const san of moves.split(' ')) {
    const move = tryMove(line.at(-1)!, san)
    if (!move) throw new Error(`Illegal test move ${san}`)
    line.push(move.after)
  }
  return line
}

describe('parseFen', () => {
  it('accepts and normalizes valid positions', () => {
    expect(parseFen(`  ${DEFAULT_POSITION}\n`)).toEqual({ ok: true, fen: DEFAULT_POSITION })
    expect(parseFen('4k3/8/8/8/8/8/8/4K2R w K -')).toEqual({ ok: true, fen: '4k3/8/8/8/8/8/8/4K2R w K - 0 1' })
  })

  it('drops castling rights the position cannot have', () => {
    expect(parseFen('4k3/8/8/8/8/8/8/4K3 w KQkq - 0 1')).toEqual({ ok: true, fen: '4k3/8/8/8/8/8/8/4K3 w - - 0 1' })
  })

  it.each([
    ['', /Enter a FEN/],
    ['hello', /6 parts/],
    ['8/8/8/8/8/8/8/8 w - - 0 1', /king/i],
    ['4k3/8/8/8/8/8/8/4K2P w - - 0 1', /pawn/i],
    ['4k3/9/8/8/8/8/8/4K3 w - - 0 1', /not valid/],
    ['4k3/8/8/8/8/8/8/4R1K1 w - - 0 1', /Black is in check, but it is White/],
    ['8/8/8/3kK3/8/8/8/8 w - - 0 1', /in check/],
    ['4k3/pppppppp/p7/8/8/8/8/4K3 w - - 0 1', /more than 8 pawns/],
    ['4k3/8/8/NNNNNNNN/NNNNNNNN/8/8/4K3 b - - 0 1', /more than 16 pieces/],
  ])('rejects %j', (fen, message) => {
    const result = parseFen(fen)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toMatch(message)
  })
})

/** Counts every sequence of legal moves of the given length. */
const perft = (fen: string, depth: number): number => {
  const moves = legalMoves(fen)
  return depth === 1 ? moves.length : moves.reduce((total, move) => total + perft(move.after, depth - 1), 0)
}

describe('legal moves', () => {
  // Published reference counts, chosen to stress castling, pins, en passant and promotion:
  // https://www.chessprogramming.org/Perft_Results
  it.each([
    [DEFAULT_POSITION, 3, 8_902],
    ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97_862],
    ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 4, 43_238],
    ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 3, 9_467],
    ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3, 62_379],
  ])('matches the reference count for %s at depth %i', { timeout: 60_000 }, (fen, depth, count) => {
    expect(perft(fen, depth)).toBe(count)
  })

  it('counts the 20 opening moves', () => {
    expect(legalMoves(DEFAULT_POSITION)).toHaveLength(20)
  })

  it('offers castling only when the king does not cross an attacked square', () => {
    const targets = (fen: string) => destinations(legalMoves(fen)).get('e1')
    expect(targets('4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1')).toEqual(expect.arrayContaining(['g1', 'c1']))
    expect(targets('4kr2/8/8/8/8/8/8/R3K2R w KQ - 0 1')).not.toContain('g1')
  })

  it('handles en passant, only right after the double step', () => {
    const line = play('e4 a6 e5 d5')
    expect(tryMove(line.at(-1)!, { from: 'e5', to: 'd6' })?.captured).toBe('p')
    expect(tryMove(play('h3 h6', line.at(-1)).at(-1)!, { from: 'e5', to: 'd6' })).toBeNull()
  })

  it('requires a promotion piece and lists the target square once', () => {
    const fen = '8/P6k/8/8/8/8/8/K7 w - - 0 1'
    expect(destinations(legalMoves(fen)).get('a7')).toEqual(['a8'])
    expect(tryMove(fen, { from: 'a7', to: 'a8' })).toBeNull()
    expect(tryMove(fen, { from: 'a7', to: 'a8', promotion: 'n' })?.san).toBe('a8=N')
  })

  it('rejects moves that leave the king in check', () => {
    expect(tryMove('4r1k1/8/8/8/8/8/4N3/4K3 w - - 0 1', { from: 'e2', to: 'c3' })).toBeNull()
  })
})

describe('positionStatus', () => {
  it.each([
    ['e4', { text: 'Black to move', check: false, checkmate: null, result: null }],
    ['e4 f5 Qh5+', { text: 'Black to move, in check', check: true, checkmate: null, result: null }],
    ['f3 e5 g4 Qh4#', { text: 'Checkmate, Black wins', check: true, checkmate: { winner: 'b', winnerSquare: 'e8', loserSquare: 'e1' }, result: '0-1' }],
    ['Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8', { text: 'Draw claimable, threefold repetition', check: false, checkmate: null, result: null }],
  ])('after %s', (moves, expected) => {
    expect(positionStatus(play(moves))).toEqual(expected)
  })

  it.each([
    ['7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', 'Draw by stalemate'],
    ['7k/8/6K1/8/8/8/8/7B b - - 0 1', 'Draw, insufficient material'],
    ['7k/8/6K1/8/8/8/8/7R w - - 100 90', 'Draw claimable, fifty-move rule'],
  ])('for %s', (fen, text) => {
    expect(positionStatus([fen]).text).toBe(text)
  })
})
