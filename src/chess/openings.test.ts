import { describe, expect, it } from 'vitest'
import { createGame, endOfLine, pathTo } from './game.ts'
import { continuations, openingOf, searchOpenings } from './openings.ts'
import { parsePgn } from './pgn.ts'
import { DEFAULT_POSITION } from 'chess.js'

const fens = (moves: string) => {
  const { game } = parsePgn(`${moves} *`)
  return pathTo(game, endOfLine(game, 0)).map((node) => node.fen)
}

describe('openings', () => {
  it('names the most specific opening reached, and keeps it after the line leaves the book', () => {
    expect(openingOf([createGame().nodes[0]!.fen])).toBeNull()
    expect(openingOf(fens('1. e4 c5'))).toMatchObject({ eco: 'B20', name: 'Sicilian Defense' })
    expect(openingOf(fens('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6'))).toMatchObject({ eco: expect.stringMatching(/^C[67]\d$/), name: expect.stringContaining('Ruy Lopez') })
    expect(openingOf(fens('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Bf1'))?.name).toContain('Ruy Lopez')
  })

  it('finds the same opening through another move order', () => {
    expect(openingOf(fens('1. c4 e6 2. d4 d5'))?.name).toBe(openingOf(fens('1. d4 d5 2. c4 e6'))?.name)
  })

  it('lists legal continuations, most named lines first', () => {
    const first = continuations(DEFAULT_POSITION)
    expect(first).toHaveLength(20)
    expect(first.slice(0, 2).map(({ move }) => move.san).sort()).toEqual(['d4', 'e4'])
    expect(first.every(({ lines }, index) => index === 0 || lines <= first[index - 1]!.lines)).toBe(true)
    expect(continuations('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1')).toEqual([])
  })

  it('searches names without accents and ECO codes', () => {
    expect(searchOpenings('najdorf')[0]).toMatchObject({ eco: 'B90', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6' })
    expect(searchOpenings('gruenfeld').length + searchOpenings('grunfeld').length).toBeGreaterThan(10)
    expect(searchOpenings('b90 english attack').every(({ eco }) => eco === 'B90')).toBe(true)
    expect(searchOpenings('  ')).toEqual([])
    expect(searchOpenings('no such opening')).toEqual([])
  })
})
