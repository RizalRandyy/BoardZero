import { useMemo } from 'react'
import { pathTo, type GameNode } from '../chess/game.ts'
import { useGame } from '../stores/game.ts'

/** Nodes from the start to the current move. */
export function useCurrentLine(): GameNode[] {
  const game = useGame((state) => state.game)
  const currentId = useGame((state) => state.currentId)
  return useMemo(() => pathTo(game, currentId), [game, currentId])
}
