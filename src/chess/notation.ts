import { Chess } from 'chess.js'
import { toPlayedMove, type PlayedMove } from './game.ts'
import { moveNumberOf, turnOf } from './position.ts'

export interface LineStep {
  move: PlayedMove
  /** Position after the move. */
  fen: string
}

/** Plays engine moves such as "e2e4" from a position, stopping at the first one that is not legal. */
export function playLine(fen: string, moves: readonly string[], limit = moves.length): LineStep[] {
  const chess = new Chess(fen)
  const steps: LineStep[] = []
  for (const uci of moves.slice(0, limit)) {
    try {
      const promotion = uci[4]
      const input = { from: uci.slice(0, 2), to: uci.slice(2, 4), ...(promotion && { promotion }) }
      const move = chess.move(input)
      steps.push({ move: toPlayedMove(move), fen: move.after })
    } catch {
      break
    }
  }
  return steps
}

/** Adds move numbers where they belong: ["12... Nf6", "13. e5", "Nd5"]. */
export function numberMoves(fen: string, sans: readonly string[]): string[] {
  let white = turnOf(fen) === 'w'
  let number = moveNumberOf(fen)
  return sans.map((san, index) => {
    const prefix = white ? `${number}. ` : index === 0 ? `${number}... ` : ''
    if (!white) number++
    white = !white
    return prefix + san
  })
}
