import { useState, type ReactNode } from 'react'
import { useBoardShortcuts } from '../../hooks/useBoardShortcuts.ts'
import { useMoveSounds } from '../../hooks/useMoveSounds.ts'
import { usePlayback } from '../../hooks/usePlayback.ts'
import { EvaluationBar } from '../evaluation/EvaluationBar.tsx'
import { BoardControls } from './BoardControls.tsx'
import { Chessboard } from './Chessboard.tsx'

interface BoardWorkspaceProps {
  title: string
  actions: ReactNode
  /** Shown between the title and the board. */
  notice?: ReactNode
  /** Mark for the square the last move went to. */
  moveMark?: ReactNode
  /** An element with the id "analysis-panel". */
  panel: ReactNode
}

/** The board with its controls next to a panel, for every page that works on a game. */
export function BoardWorkspace({ title, actions, notice, moveMark, panel }: BoardWorkspaceProps) {
  const [panelOpen, setPanelOpen] = useState(true)
  useBoardShortcuts()
  usePlayback()
  useMoveSounds()

  return (
    <div className="flex flex-1 flex-col gap-3 p-3 md:min-h-[30rem] md:p-4">
      <div className="flex items-center gap-2">
        <h1 className="sr-only md:not-sr-only md:mr-auto md:text-lg md:font-bold">{title}</h1>
        {actions}
      </div>
      {notice}
      <div
        className={`flex min-h-0 flex-1 flex-col gap-3 md:grid md:grid-rows-1 md:gap-4 ${
          panelOpen
            ? 'tablet-portrait:grid-rows-[minmax(0,1fr)_19rem] tablet-landscape:grid-cols-[minmax(0,1fr)_18rem] lg:grid-cols-[minmax(0,1fr)_23rem] xl:grid-cols-[minmax(0,1fr)_27rem]'
            : ''
        }`}
      >
        <section aria-label="Board" className="flex min-h-0 flex-col gap-2">
          <div className="board-stage flex justify-center md:min-h-0 md:flex-1">
            <div className="board-fit">
              <EvaluationBar />
              <Chessboard moveMark={moveMark} />
            </div>
          </div>
          <BoardControls panelOpen={panelOpen} onTogglePanel={() => setPanelOpen((open) => !open)} />
        </section>
        {/* Hiding applies from tablet width up; on phones the panel's own sections collapse. */}
        <div className={`min-h-0 md:grid ${panelOpen ? '' : 'md:hidden'}`}>{panel}</div>
      </div>
    </div>
  )
}
