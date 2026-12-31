import { FileUp } from 'lucide-react'
import { useState } from 'react'
import { BoardWorkspace } from '../../components/chessboard/BoardWorkspace.tsx'
import { Button } from '../../components/common/Button.tsx'
import { ImportWarnings } from '../../components/dialogs/ImportWarnings.tsx'
import { PgnDialog } from '../../components/dialogs/PgnDialog.tsx'
import { CategoryIcon } from '../../components/game-review/CategoryIcon.tsx'
import { ReviewPanel } from '../../components/game-review/ReviewPanel.tsx'
import { SaveButton } from '../../components/history/SaveButton.tsx'
import { useGameReview } from '../../hooks/useGameReview.ts'
import { useGame } from '../../stores/game.ts'

export default function GameReviewPage() {
  const [importing, setImporting] = useState(false)
  const [warnings, setWarnings] = useState<string[]>([])
  const review = useGameReview()
  const category = useGame((state) => (state.preview ? undefined : review.categories.get(state.currentId)))

  return (
    <>
      <BoardWorkspace
        title="Game Review"
        actions={
          <>
            <Button icon={FileUp} className="max-md:flex-1" onClick={() => setImporting(true)}>
              Import PGN
            </Button>
            <SaveButton />
          </>
        }
        notice={<ImportWarnings warnings={warnings} onDismiss={() => setWarnings([])} />}
        moveMark={category && <CategoryIcon category={category} className="size-full shadow-md ring-1 ring-white/80" />}
        panel={<ReviewPanel review={review} />}
      />
      {importing && <PgnDialog onClose={() => setImporting(false)} onImported={setWarnings} />}
    </>
  )
}
