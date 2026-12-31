import { FileUp, Plus, TextCursorInput } from 'lucide-react'
import { useState } from 'react'
import { createGame } from '../../chess/game.ts'
import { AnalysisPanel } from '../../components/analysis/AnalysisPanel.tsx'
import { BoardWorkspace } from '../../components/chessboard/BoardWorkspace.tsx'
import { Button } from '../../components/common/Button.tsx'
import { FenDialog } from '../../components/dialogs/FenDialog.tsx'
import { SaveButton } from '../../components/history/SaveButton.tsx'
import { ImportWarnings } from '../../components/dialogs/ImportWarnings.tsx'
import { PgnDialog } from '../../components/dialogs/PgnDialog.tsx'
import { useAutoAnalysis } from '../../hooks/useAutoAnalysis.ts'
import { useGame } from '../../stores/game.ts'

const ACTION = 'max-md:flex-1 max-md:px-2 max-[23rem]:[&>svg]:hidden'

export function AnalysisPage() {
  const [dialog, setDialog] = useState<'pgn' | 'fen' | null>(null)
  const [warnings, setWarnings] = useState<string[]>([])
  const closeDialog = () => setDialog(null)
  useAutoAnalysis()

  return (
    <>
      <BoardWorkspace
        title="Analysis"
        actions={
          <>
            <Button icon={FileUp} className={ACTION} onClick={() => setDialog('pgn')}>
              Import PGN
            </Button>
            <Button icon={TextCursorInput} className={ACTION} onClick={() => setDialog('fen')}>
              Load FEN
            </Button>
            <SaveButton />
            <Button
              icon={Plus}
              variant="primary"
              className={ACTION}
              onClick={() => {
                useGame.getState().open(createGame())
                setWarnings([])
              }}
            >
              <span>
                New<span className="max-md:sr-only"> analysis</span>
              </span>
            </Button>
          </>
        }
        notice={<ImportWarnings warnings={warnings} onDismiss={() => setWarnings([])} />}
        panel={<AnalysisPanel />}
      />
      {dialog === 'pgn' && <PgnDialog onClose={closeDialog} onImported={setWarnings} />}
      {dialog === 'fen' && <FenDialog onClose={closeDialog} />}
    </>
  )
}
