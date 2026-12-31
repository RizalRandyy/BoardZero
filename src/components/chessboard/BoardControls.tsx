import {
  ArrowUpDown,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  PanelRight,
  Pause,
  Play,
  Redo2,
  RotateCcw,
  Undo2,
} from 'lucide-react'
import { ROOT_ID } from '../../chess/game.ts'
import { track } from '../../analytics/analytics.ts'
import { canGoBack, canGoForward, useGame } from '../../stores/game.ts'
import { usePreferences } from '../../stores/preferences.ts'
import { IconButton } from '../common/Button.tsx'

// Store actions never change, so reading them once is enough.
const { first, previous, next, last, reset, undo, redo, setPlaying } = useGame.getState()

interface BoardControlsProps {
  panelOpen: boolean
  onTogglePanel: () => void
}

export function BoardControls({ panelOpen, onTogglePanel }: BoardControlsProps) {
  const orientation = usePreferences((state) => state.orientation)
  const update = usePreferences((state) => state.update)
  const atStart = !useGame(canGoBack)
  const atEnd = !useGame(canGoForward)
  const previewing = useGame((state) => state.preview !== null)
  const empty = useGame((state) => state.game.nextId === ROOT_ID + 1)
  const canUndo = useGame((state) => state.past.length > 0)
  const canRedo = useGame((state) => state.future.length > 0)
  const playing = useGame((state) => state.playing)

  return (
    <div role="toolbar" aria-label="Board controls" className="flex items-center justify-center md:gap-x-4">
      <div className="flex max-md:contents">
        <IconButton
          icon={ArrowUpDown}
          label="Flip board"
          onClick={() => {
            update({ orientation: orientation === 'white' ? 'black' : 'white' })
            track('board_flipped', { method: 'button' })
          }}
        />
        <IconButton icon={RotateCcw} label="Reset position" disabled={empty} onClick={reset} />
      </div>
      <div className="flex max-md:contents">
        <IconButton icon={ChevronFirst} label="First move" disabled={atStart} onClick={first} />
        <IconButton icon={ChevronLeft} label="Previous move" disabled={atStart} onClick={previous} />
        <IconButton
          icon={playing ? Pause : Play}
          label={playing ? 'Pause' : 'Play through moves'}
          disabled={previewing || (atEnd && !playing)}
          onClick={() => setPlaying(!playing)}
        />
        <IconButton
          icon={ChevronRight}
          label="Next move"
          disabled={atEnd}
          onClick={() => {
            setPlaying(false)
            next()
          }}
        />
        <IconButton icon={ChevronLast} label="Last move" disabled={atEnd} onClick={last} />
      </div>
      <div className="flex max-md:contents">
        <IconButton icon={Undo2} label="Undo" disabled={!canUndo} onClick={undo} />
        <IconButton icon={Redo2} label="Redo" disabled={!canRedo} onClick={redo} />
        <IconButton
          icon={PanelRight}
          label={panelOpen ? 'Hide analysis panel' : 'Show analysis panel'}
          aria-expanded={panelOpen}
          aria-controls="analysis-panel"
          onClick={onTogglePanel}
          className="max-md:hidden"
        />
      </div>
    </div>
  )
}
