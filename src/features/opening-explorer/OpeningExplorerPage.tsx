import { Plus } from 'lucide-react'
import { useLayoutEffect } from 'react'
import { createGame } from '../../chess/game.ts'
import { BoardWorkspace } from '../../components/chessboard/BoardWorkspace.tsx'
import { Button } from '../../components/common/Button.tsx'
import { ExplorerPanel } from '../../components/openings/ExplorerPanel.tsx'
import { useAutoAnalysis } from '../../hooks/useAutoAnalysis.ts'
import { enterExplorer } from '../../stores/explorer.ts'
import { useGame } from '../../stores/game.ts'

function Explorer() {
  useAutoAnalysis()
  return (
    <BoardWorkspace
      title="Opening Explorer"
      actions={
        <Button icon={Plus} className="max-md:flex-1" onClick={() => useGame.getState().open(createGame())}>
          Start over
        </Button>
      }
      panel={<ExplorerPanel />}
    />
  )
}

export default function OpeningExplorerPage() {
  const exploring = useGame((state) => state.exploring)
  useLayoutEffect(enterExplorer, [])
  // Nothing may show or analyze the user's own game before the boards are switched.
  return exploring ? <Explorer /> : null
}
