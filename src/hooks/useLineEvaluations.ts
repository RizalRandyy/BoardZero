import { useMemo } from 'react'
import { pathTo, positionKey, type Game } from '../chess/game.ts'
import { numberMoves } from '../chess/notation.ts'
import { positionStatus, turnOf } from '../chess/position.ts'
import { whiteShare, type Score } from '../engine/score.ts'
import { RULES } from '../review/categories.ts'
import { bestAnalysis, useEngine, type EngineTarget } from '../stores/engine.ts'
import { useGame } from '../stores/game.ts'

/** Loss of winning chances, on a scale from 0 to 1, that makes a move stand out. */
export const SWING = RULES.loss.inaccuracy
export const BIG_SWING = RULES.loss.mistake

export interface LinePoint {
  id: number
  /** "9... b5", or "Start". */
  label: string
  target: EngineTarget
  /** White's share of the winning chances, or null while the position has not been analyzed. */
  share: number | null
  score: Score | null
  /** Set when the position ends the game: its value follows from the rules, not from the engine. */
  result: '1-0' | '0-1' | '1/2-1/2' | null
  /** How much the player who moved here gave away, when it is enough to stand out. */
  swing: number | null
}

export const RESULT_SHARE = { '1-0': 1, '0-1': 0, '1/2-1/2': 0.5 } as const

/** Every position from the start to `endId`, ready for the engine. */
export function linePositions(game: Game, endId: number) {
  const path = pathTo(game, endId)
  const fens = path.map((node) => node.fen)
  const moves = path.flatMap((node) => (node.move ? [node.move.uci] : []))
  return path.map((node, index) => {
    const parent = path[index - 1]
    return {
      id: node.id,
      label: parent && node.move ? numberMoves(parent.fen, [node.move.san])[0]! : 'Start',
      target: { key: positionKey(game, node.id), fen: node.fen, startFen: fens[0]!, moves: moves.slice(0, index) },
      // Only the last position of a line can end the game.
      result: index === path.length - 1 ? positionStatus(fens).result : null,
    }
  })
}

/** Evaluations along the line being followed, from the starting position to its last move. */
export function useLineEvaluations(): LinePoint[] {
  const game = useGame((state) => state.game)
  const tipId = useGame((state) => state.tipId)
  const analysis = useEngine((state) => state.analysis)
  const known = useEngine((state) => state.known)
  const status = useEngine((state) => state.status)

  const positions = useMemo(() => linePositions(game, tipId), [game, tipId])

  return useMemo(() => {
    let before: { share: number; fen: string } | null = null
    return positions.map((position) => {
      const score = bestAnalysis({ analysis, known, status }, position.target.key)?.lines[0]?.score ?? null
      const share = position.result ? RESULT_SHARE[position.result] : score && whiteShare(score)
      let swing: number | null = null
      if (before && share !== null) {
        const loss = turnOf(before.fen) === 'w' ? before.share - share : share - before.share
        if (loss >= SWING) swing = loss
      }
      before = share === null ? null : { share, fen: position.target.fen }
      return { ...position, score, share, swing }
    })
  }, [positions, analysis, known, status])
}
