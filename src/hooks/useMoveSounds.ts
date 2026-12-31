import { useEffect } from 'react'
import { getNode } from '../chess/game.ts'
import { boardMove, useGame } from '../stores/game.ts'
import { usePreferences } from '../stores/preferences.ts'
import { playSound, soundOf } from '../utils/sounds.ts'

/** Plays a sound when the board goes one move forward: by playing, stepping or playback. */
export function useMoveSounds(): void {
  useEffect(
    () =>
      useGame.subscribe((state, previous) => {
        if (state.origin !== previous.origin || !usePreferences.getState().sounds) return
        const { preview, game, currentId } = state
        const forward = preview
          ? preview.index === (previous.preview?.index ?? 0) + 1
          : !previous.preview && currentId !== previous.currentId && getNode(game, currentId).parentId === previous.currentId
        const move = boardMove(state)
        if (forward && move) playSound(soundOf(move.san))
      }),
    [],
  )
}
