/** An evaluation from White's point of view: positive always favors White. */
export interface Score {
  type: 'cp' | 'mate'
  /** Centipawns, or moves until mate. */
  value: number
}

/** UCI engines report scores for the side to move; the whole app uses White's point of view. */
export function toWhiteView(score: Score, turn: 'w' | 'b'): Score {
  return turn === 'w' || score.value === 0 ? score : { type: score.type, value: -score.value }
}

/** Formats as "+0.35", "−1.20", "M3" or "−M3". Pass 1 decimal where space is tight. */
export function formatScore({ type, value }: Score, decimals = 2): string {
  const sign = value < 0 ? '−' : ''
  if (type === 'mate') return `${sign}M${Math.abs(value)}`
  const pawns = (Math.abs(value) / 100).toFixed(decimals)
  if (Number(pawns) === 0) return (0).toFixed(decimals)
  return `${sign || '+'}${pawns}`
}

/**
 * White's winning chances, from 0 to 1. A logistic curve whose slope Lichess fitted to real games:
 * https://lichess.org/page/accuracy
 * Evaluations beyond ten pawns count as ten, so that only a forced mate reaches 0 or 1.
 */
export function winningChances({ type, value }: Score): number {
  if (type === 'mate') return value > 0 ? 1 : 0
  return 1 / (1 + Math.exp(-0.00368208 * Math.max(-1000, Math.min(1000, value))))
}

/** White's share of the evaluation bar. The step from 0 to +1 is far more visible than the step from +8 to +9. */
export function whiteShare(score: Score): number {
  // Never completely full: that is reserved for a forced mate.
  return score.type === 'mate' ? winningChances(score) : Math.min(0.97, Math.max(0.03, winningChances(score)))
}
