import { describe, expect, it } from 'vitest'
import { createGame, endOfLine, getNode, pathTo, ROOT_ID, type Game } from './game.ts'
import { parseHeaders, parsePgn, splitPgn, toPgn } from './pgn.ts'

const mainLine = (game: Game) =>
  pathTo(game, endOfLine(game, ROOT_ID))
    .slice(1)
    .map((node) => node.move!.san)
    .join(' ')

const ANNOTATED = `[Event "Test \\"Cup\\""]
[White "Ada"]
[Black "Bo"]
[Result "1-0"]
[WhiteElo "2100"]

{ Intro } 1. e4! { best [%clk 0:10:00] } e5 (1... c5 $14 2. Nf3 (2. c3 d5) 2... d6) (1... { solid } e6)
2. Nf3 Nc6 ; line comment
3. Bb5 a6?! 1-0`

describe('parsePgn', () => {
  it('reads headers, comments, glyphs and nested variations', () => {
    const { game, warnings } = parsePgn(ANNOTATED)
    expect(warnings).toEqual([])
    expect(game.headers).toMatchObject({ Event: 'Test "Cup"', White: 'Ada', WhiteElo: '2100', Result: '1-0' })
    expect(mainLine(game)).toBe('e4 e5 Nf3 Nc6 Bb5 a6')
    const root = getNode(game, ROOT_ID)
    expect(root.comment).toBe('Intro')
    const e4 = getNode(game, root.children[0]!)
    expect(e4).toMatchObject({ nags: [1], comment: 'best [%clk 0:10:00]' })
    const replies = e4.children.map((id) => getNode(game, id))
    expect(replies.map((node) => node.move?.san)).toEqual(['e5', 'c5', 'e6'])
    expect(replies[1]?.nags).toEqual([14])
    expect(replies[1]?.children).toHaveLength(2)
    expect(replies[2]?.commentBefore).toBe('solid')
  })

  it('survives an export and re-import unchanged', () => {
    const { game } = parsePgn(ANNOTATED)
    const pgn = toPgn(game)
    const again = parsePgn(pgn)
    expect(toPgn(again.game)).toBe(pgn)
    const strip = ({ nodes }: Game) =>
      Object.values(nodes).map(({ move, fen, comment, commentBefore, nags }) => ({ move, fen, comment, commentBefore, nags }))
    const key = (node: unknown) => JSON.stringify(node)
    expect(strip(again.game).map(key).sort()).toEqual(strip(game).map(key).sort())
  })

  it('starts from a FEN header, with Black to move', () => {
    const fen = '4k3/8/8/8/8/8/4P3/4K3 b - - 3 40'
    const { game } = parsePgn(`[FEN "${fen}"]\n[SetUp "1"]\n\n40... Kd7 41. e4 *`)
    expect(mainLine(game)).toBe('Kd7 e4')
    expect(toPgn(game)).toContain(`[FEN "${fen}"]`)
    expect(toPgn(game)).toContain('40... Kd7 41. e4 *')
  })

  it('accepts sloppy but common notation', () => {
    const { game } = parsePgn('1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.0-0 Nf6 5.d4 exd4 6.e5 d5 7.exd6 e.p. 1/2-1/2')
    expect(mainLine(game)).toBe('e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d4 exd4 e5 d5 exd6')
    expect(game.headers.Result).toBe('1/2-1/2')
  })

  it('names the move that breaks the main line', () => {
    expect(() => parsePgn('1. e4 e5 2. Ke3')).toThrow('2. Ke3 is not a legal move')
    expect(() => parsePgn('1. e4 Nd4')).toThrow('1... Nd4 is not a legal move')
  })

  it('keeps the game when only a variation is broken', () => {
    const { game, warnings } = parsePgn('1. e4 (1. d4 d5 2. Kd5 (2. c4 e6) e6) (1. c4) e5 2. Nf3 *')
    expect(mainLine(game)).toBe('e4 e5 Nf3')
    expect(getNode(game, ROOT_ID).children.map((id) => getNode(game, id).move?.san)).toEqual(['e4', 'd4', 'c4'])
    expect(warnings).toEqual(['A variation was cut short at 2. Kd5, which is not a legal move.'])
  })

  it.each([
    ['hello there', /not a legal move/],
    ['', /No chess game/],
    ['1. e4 { open', /closing brace/],
    ['1. e4 ) e5', /closing parenthesis/],
    ['[Variant "Atomic"]\n\n1. e4', /Atomic/],
    ['[FEN "nonsense"]\n\n1. e4', /starting position/],
  ])('explains what is wrong with %j', (pgn, message) => {
    expect(() => parsePgn(pgn)).toThrow(message)
  })
})

describe('splitPgn', () => {
  it('separates games and ignores clock tags inside comments', () => {
    const two = `\uFEFF[Event "A"]\n[White "X"]\n\n1. e4 {\n[%clk 0:01] } e5 1-0\n\n[Event "B"]\r\n\r\n1. d4 *\n`
    const games = splitPgn(two)
    expect(games.map((game) => parseHeaders(game).Event)).toEqual(['A', 'B'])
    expect(games.map((game) => mainLine(parsePgn(game).game))).toEqual(['e4 e5', 'd4'])
  })

  it('handles 20,000 games quickly', () => {
    const file = `${ANNOTATED}\n\n`.repeat(20_000)
    const start = performance.now()
    expect(splitPgn(file)).toHaveLength(20_000)
    expect(performance.now() - start).toBeLessThan(1500)
  })
})

describe('toPgn', () => {
  it('writes the standard tags for an empty game', () => {
    expect(toPgn(createGame())).toBe(
      '[Event "?"]\n[Site "?"]\n[Date "????.??.??"]\n[Round "?"]\n[White "?"]\n[Black "?"]\n[Result "*"]\n\n*\n',
    )
  })

  it('records checkmate as the result', () => {
    expect(toPgn(parsePgn('1. f3 e5 2. g4 Qh4#').game)).toMatch(/\[Result "0-1"\][^]*Qh4# 0-1\n$/)
  })

  it('wraps lines at 80 characters', () => {
    const pgn = toPgn(parsePgn(`1. e4 { ${'long comment '.repeat(30)}} e5 *`).game)
    expect(Math.max(...pgn.split('\n').map((line) => line.length))).toBeLessThanOrEqual(80)
  })
})
