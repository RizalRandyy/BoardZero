import { useEffect } from 'react'
import { nextNodeId, useGame } from '../stores/game.ts'

const STEP_MS = 1000

/** Steps through the current line while playback is on, and stops at its end. */
export function usePlayback(): void {
  const playing = useGame((state) => state.playing)
  const nextId = useGame(nextNodeId)

  useEffect(() => {
    if (!playing) return
    if (nextId === null) {
      useGame.getState().setPlaying(false)
      return
    }
    const timer = setTimeout(useGame.getState().next, STEP_MS)
    return () => clearTimeout(timer)
  }, [playing, nextId])

  useEffect(() => () => useGame.getState().setPlaying(false), [])
}
