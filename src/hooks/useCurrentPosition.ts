import { useMemo } from 'react'
import { pathTo, positionKey } from '../chess/game.ts'
import { positionStatus, type PositionStatus } from '../chess/position.ts'
import type { EngineTarget } from '../stores/engine.ts'
import { useGame } from '../stores/game.ts'

/** The position on the board, in the form the engine needs, with its game status. */
export function useCurrentPosition(): { target: EngineTarget; status: PositionStatus } {
  const game = useGame((state) => state.game)
  const currentId = useGame((state) => state.currentId)
  return useMemo(() => {
    const path = pathTo(game, currentId)
    const fens = path.map((node) => node.fen)
    const moves = path.flatMap((node) => (node.move ? [node.move.uci] : []))
    const startFen = fens[0]!
    return {
      target: { key: positionKey(game, currentId), fen: fens.at(-1)!, startFen, moves },
      status: positionStatus(fens),
    }
  }, [game, currentId])
}
