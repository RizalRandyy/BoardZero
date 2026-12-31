import data from '../data/openings.txt?raw'
import type { PlayedMove } from './game.ts'
import { toPlayedMove } from './game.ts'
import { legalMoves } from './position.ts'

export interface Opening {
  eco: string
  name: string
  /** One way to reach it, in standard notation without move numbers. */
  moves: string
}

interface Entry {
  /** How many named lines of the dataset pass through this position. This is not a number of games. */
  lines: number
  opening: Opening | null
}

let entries: Map<string, Entry> | undefined

function dataset(): Map<string, Entry> {
  entries ??= new Map(
    data
      .trimEnd()
      .split(/\r?\n/)
      .map((row) => {
        const [position, lines, eco, name, moves] = row.split('\t')
        return [position!, { lines: Number(lines), opening: eco ? { eco, name: name!, moves: moves! } : null }]
      }),
  )
  return entries
}

/** Move counters are ignored, so transpositions lead to the same entry. */
const entryAt = (fen: string) => dataset().get(fen.split(' ').slice(0, 4).join(' '))

/** True when the position occurs in a named opening. */
export const isBookPosition = (fen: string): boolean => entryAt(fen) !== undefined

/** How many moves at the start of a line are book moves: the line must not have left the book before. */
export function bookLength(fens: readonly string[]): number {
  const left = fens.findIndex((fen) => !isBookPosition(fen))
  return Math.max(0, (left === -1 ? fens.length : left) - 1)
}

/** The most specific opening a line of positions has reached so far. */
export function openingOf(fens: readonly string[]): Opening | null {
  for (let index = fens.length - 1; index >= 0; index--) {
    const opening = entryAt(fens[index]!)?.opening
    if (opening) return opening
  }
  return null
}

export interface Continuation {
  move: PlayedMove
  lines: number
  /** Set when this move reaches a position with a name of its own. */
  opening: Opening | null
}

/** Moves that stay within named openings, the ones with the most named lines first. */
export function continuations(fen: string): Continuation[] {
  return legalMoves(fen)
    .flatMap((move) => {
      const entry = entryAt(move.after)
      return entry ? [{ move: toPlayedMove(move), ...entry }] : []
    })
    .sort((a, b) => b.lines - a.lines || a.move.san.localeCompare(b.move.san))
}

/** Openings whose name or ECO code contains every word, shortest lines first. */
export function searchOpenings(query: string): Opening[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  const plain = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
  const wanted = words.map(plain)
  return [...dataset().values()]
    .flatMap(({ opening }) => (opening ? [opening] : []))
    .filter(({ eco, name }) => {
      const text = plain(`${eco} ${name}`)
      return wanted.every((word) => text.includes(word))
    })
    .sort((a, b) => a.moves.length - b.moves.length || a.name.localeCompare(b.name))
}
