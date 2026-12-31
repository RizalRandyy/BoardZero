import type { Score } from './score.ts'

export interface UciInfo {
  depth: number
  multiPv: number
  /** As reported by the engine: from the point of view of the side to move. */
  score: Score
  nodes: number
  nodesPerSecond: number
  timeMs: number
  pv: string[]
}

const MOVE = /^[a-h][1-8][a-h][1-8][qrbn]?$/

/** Parses an "info" line that carries a complete evaluation; returns null for any other line. */
export function parseInfo(line: string): UciInfo | null {
  const words = line.trim().split(/\s+/)
  if (words[0] !== 'info' || words[1] === 'string') return null

  const pvStart = words.indexOf('pv')
  const head = pvStart === -1 ? words : words.slice(0, pvStart)
  // Bounds are partial results that the engine corrects moments later.
  if (pvStart === -1 || head.includes('lowerbound') || head.includes('upperbound')) return null

  const number = (name: string, fallback: number) => {
    const index = head.indexOf(name)
    const value = index === -1 ? Number.NaN : Number(head[index + 1])
    return Number.isFinite(value) ? value : fallback
  }
  const scoreIndex = head.indexOf('score')
  const type = head[scoreIndex + 1]
  const value = Number(head[scoreIndex + 2])
  if (scoreIndex === -1 || (type !== 'cp' && type !== 'mate') || !Number.isFinite(value)) return null

  const pv = words.slice(pvStart + 1)
  if (pv.length === 0 || !pv.every((move) => MOVE.test(move))) return null

  return {
    depth: number('depth', 0),
    multiPv: number('multipv', 1),
    score: { type, value },
    nodes: number('nodes', 0),
    nodesPerSecond: number('nps', 0),
    timeMs: number('time', 0),
    pv,
  }
}

export type SearchLimit =
  /** With `seconds`, whichever limit comes first ends the search. */
  | { type: 'depth'; depth: number; seconds?: number }
  | { type: 'time'; seconds: number }
  | { type: 'infinite' }

export function goCommand(limit: SearchLimit): string {
  if (limit.type === 'depth') return `go depth ${limit.depth}${limit.seconds ? ` movetime ${limit.seconds * 1000}` : ''}`
  if (limit.type === 'time') return `go movetime ${limit.seconds * 1000}`
  return 'go infinite'
}

/** Sends the moves as well as the start, so the engine can see repetitions. */
export function positionCommand(startFen: string, moves: readonly string[]): string {
  return `position fen ${startFen}${moves.length > 0 ? ` moves ${moves.join(' ')}` : ''}`
}
