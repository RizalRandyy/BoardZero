import { describe, expect, it } from 'vitest'
import { getNode, positionKey } from '../chess/game.ts'
import { parsePgn, toPgn } from '../chess/pgn.ts'
import type { MoveReview } from '../review/review.ts'
import { toReviewedPgn } from '../review/annotatedPgn.ts'
import type { Analysis } from '../stores/engine.ts'
import { defaultName, describeGame, nodesInOrder, packEvaluations, readRecord, selectRecords, unpackEvaluations, type RecordFilter } from './records.ts'

const PGN = `[Event "Club night"]
[White "Ann"]
[Black "Ben"]
[Date "2026.12.??"]
[Result "1-0"]

1. e4 { good } e5 (1... c5 2. Nf3 (2. Nc3 Nc6) 2... d6) (1... e6) 2. Nf3 $1 Nc6 1-0`

const analysis = (key: string, value: number): Analysis => ({
  key, fen: '', depth: 14, nodes: 1000, nodesPerSecond: 500,
  lines: [{ score: { type: 'cp', value }, depth: 14, pv: ['e2e4', 'e7e5'] }],
})

describe('records', () => {
  const { game } = parsePgn(PGN)

  it('describes a game and a bare position', () => {
    expect(describeGame(game, { eco: 'C44', name: 'King’s Knight Opening' })).toMatchObject({
      kind: 'game', white: 'Ann', black: 'Ben', date: '2026.12', result: '1-0', eco: 'C44', plies: 4,
    })
    expect(defaultName(game)).toBe('Ann – Ben')
    const position = parsePgn('[FEN "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1"]\n\n*').game
    expect(describeGame(position, null)).toMatchObject({ kind: 'position', white: '', plies: 0 })
    expect(defaultName(position, new Date(2026, 11, 31))).toBe('Position, Dec 31, 2026')
  })

  it('takes the result from the final position when no result is given', () => {
    const result = (pgn: string) => describeGame(parsePgn(pgn).game, null).result
    const stalemate = '1. e3 a5 2. Qh5 Ra6 3. Qxa5 h5 4. h4 Rah6 5. Qxc7 f6 6. Qxd7+ Kf7 7. Qxb7 Qd3 8. Qxb8 Qh7 9. Qxc8 Kg6 10. Qe6'
    expect(result('1. f3 e5 2. g4 Qh4# *')).toBe('0-1')
    expect(result('1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# *')).toBe('1-0')
    expect(result(stalemate + ' *')).toBe('1/2-1/2')
    expect(result('1. f3 e5 2. g4 *'), 'still going on').toBe('')
    expect(result('1. f3 e5 2. g4 Nc6 (2... Qh4#) *'), 'mate in a variation only').toBe('')
    expect(result('1. e4 e5 1-0'), 'resigned').toBe('1-0')
  })

  it('completes the result of entries saved without it', () => {
    const saved = { id: 'a', name: 'Mate', pgn: toPgn(parsePgn('1. f3 e5 2. g4 Qh4# *').game), result: '' }
    expect(readRecord(saved)!.result).toBe('0-1')
    expect(selectRecords([readRecord(saved)!], '', 'newest', 'open')).toEqual([])
    expect(readRecord({ ...saved, pgn: '[Result "*"]\n\n1. f3 *' })!.result).toBe('')
  })

  it('repairs incomplete records and rejects useless ones', () => {
    expect(readRecord({ id: 'a', pgn: '1. e4 *', name: 5, plies: 'x', createdAt: 7 })).toMatchObject({
      name: 'Untitled', plies: 0, updatedAt: 7, kind: 'game', white: '',
    })
    for (const bad of [null, 3, {}, { id: 'a' }, { id: 'a', pgn: ' ' }, { id: 1, pgn: '*' }]) expect(readRecord(bad)).toBeNull()
  })

  it('searches all words and sorts', () => {
    const make = (id: string, name: string, updatedAt: number, opening = '') => readRecord({ id, pgn: '*', name, updatedAt, opening })!
    const all = [make('1', 'Round 10', 2), make('2', 'Round 9', 3, 'Sicilian Defense'), make('3', 'Blitz', 1, 'Sicilian Defense')]
    const ids = (query: string, order: 'newest' | 'oldest' | 'name') => selectRecords(all, query, order).map(({ id }) => id).join('')
    expect(ids('', 'newest')).toBe('213')
    expect(ids('', 'oldest')).toBe('312')
    expect(ids('', 'name')).toBe('321')
    expect(ids('SICILIAN round', 'newest')).toBe('2')
  })

  it('filters by result, ignores accents and sorts by the date played', () => {
    const make = (id: string, rest: object) => readRecord({ id, pgn: '*', name: id, updatedAt: Number(id), ...rest })!
    const all = [
      make('1', { result: '1-0', date: '2024.05.01', opening: 'Sicilian Defense: Petronić Attack' }),
      make('2', { result: '1/2-1/2', date: '2025.01' }),
      make('3', { result: '' }),
      make('4', { kind: 'position', result: '0-1' }),
      make('5', { result: '0-1', date: '2024.05.01' }),
    ]
    const ids = (...args: [string, 'newest' | 'played', RecordFilter?]) => selectRecords(all, ...args).map(({ id }) => id).join('')
    expect((['white', 'black', 'draw', 'open', 'position'] as const).map((filter) => ids('', 'newest', filter))).toEqual(['1', '5', '2', '3', '4'])
    expect(ids('petronic', 'newest')).toBe('1')
    expect(ids('PETRONIĆ', 'newest')).toBe('1')
    expect(ids('petronic', 'newest', 'draw')).toBe('')
    expect(ids('', 'played')).toBe('25143')
  })

  it('ties engine results to the same positions after a round trip through PGN', () => {
    const again = parsePgn(toPgn(game)).game
    expect(nodesInOrder(again).map(({ fen }) => fen)).toEqual(nodesInOrder(game).map(({ fen }) => fen))

    const keys = nodesInOrder(game).map(({ id }) => positionKey(game, id))
    const known = new Map(keys.map((key, index) => [key, analysis(key, index)]))
    const review = new Map([[keys[1]!, { analysis: analysis(keys[1]!, 99), requested: 12 }]])
    // What IndexedDB gives back is a structured clone.
    const stored = structuredClone(packEvaluations('x', game, known, review))
    const restored = unpackEvaluations(stored, again)
    expect(restored.known.map(({ key, lines }) => [key, lines[0]!.score.value])).toEqual(keys.map((key, index) => [key, index]))
    expect(restored.known[1]!.fen).toBe(getNode(again, 1).fen)
    expect(restored.review).toMatchObject([{ requested: 12, analysis: { key: keys[1], lines: [{ pv: ['e2e4', 'e7e5'] }] } }])
  })

  it('drops engine results that are damaged or belong to another tree', () => {
    const key = positionKey(game, 0)
    const stored = packEvaluations('x', game, new Map([[key, analysis(key, 5)]]), new Map())
    const none = { known: [], review: [] }
    expect(unpackEvaluations(undefined, game)).toEqual(none)
    expect(unpackEvaluations({ ...stored, nodeCount: 3 }, game)).toEqual(none)
    expect(unpackEvaluations({ ...stored, known: [null, [500, 1], [0, 14, 1, 1, 0, [['cp', 'x', 1, 'e2e4']]]] }, game)).toEqual(none)
    expect(unpackEvaluations({ ...stored, known: 'x' }, game)).toEqual(none)
  })
})

describe('reviewed PGN', () => {
  it('adds glyphs, evaluations and better moves, and can be read back', () => {
    const { game } = parsePgn('1. e4 { mine } f6 2. d4 $1 g5 *')
    const review = (id: number, category: MoveReview['category'], value: number, isBest: boolean) =>
      [id, { id, category, isBest, best: { san: 'Nf6' }, scoreAfter: { type: 'cp', value } } as MoveReview] as const
    const moves = new Map([review(1, 'best', 30, true), review(2, 'mistake', 135, false), review(3, 'blunder', -20, false)])
    const pgn = toReviewedPgn(game, moves, { ECO: 'B00', Opening: 'Barnes Defense' })
    expect(pgn).toContain('[ECO "B00"]')
    const text = pgn.split('\n\n')[1]!.replace(/\s+/g, ' ').trim()
    expect(text).toBe('1. e4 { mine [%eval 0.30] } 1... f6 $2 { [%eval 1.35] Mistake. Nf6 was best. } 2. d4 $1 { [%eval -0.20] Blunder. Nf6 was best. } 2... g5 *')
    expect(parsePgn(pgn).warnings).toEqual([])
  })
})
