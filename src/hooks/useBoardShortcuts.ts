import { useEffect } from 'react'
import { track } from '../analytics/analytics.ts'
import { useGame } from '../stores/game.ts'
import { usePreferences } from '../stores/preferences.ts'

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable]') !== null

export function useBoardShortcuts(): void {
  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if (isTyping(event.target) || document.querySelector('dialog[open]')) return
      const game = useGame.getState()
      const key = event.key.toLowerCase()

      let action: (() => void) | undefined
      if (event.ctrlKey || event.metaKey) {
        if (key === 'z') action = event.shiftKey ? game.redo : game.undo
        else if (key === 'y') action = game.redo
      } else if (!event.altKey && !event.shiftKey) {
        if (key === 'f') {
          const { orientation, update } = usePreferences.getState()
          action = () => {
            update({ orientation: orientation === 'white' ? 'black' : 'white' })
            track('board_flipped', { method: 'keyboard' })
          }
        } else {
          action = {
            arrowleft: game.previous,
            arrowright: () => {
              game.setPlaying(false)
              game.next()
            },
            arrowup: game.first,
            arrowdown: game.last,
            home: game.first,
            end: game.last,
            escape: game.preview ? game.endPreview : undefined,
          }[key]
        }
      }
      if (!action) return
      event.preventDefault()
      action()
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [])
}
