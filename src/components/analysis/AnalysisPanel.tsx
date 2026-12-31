import { Download } from 'lucide-react'
import { getNode } from '../../chess/game.ts'
import { toPgn } from '../../chess/pgn.ts'
import { useCurrentPosition } from '../../hooks/useCurrentPosition.ts'
import { useGame } from '../../stores/game.ts'
import { track } from '../../analytics/analytics.ts'
import { gameBucket } from '../../analytics/events.ts'
import { downloadText, PGN_TYPE, pgnFileName } from '../../utils/download.ts'
import { Button } from '../common/Button.tsx'
import { CopyButton } from '../common/CopyButton.tsx'
import { EvaluationGraph } from '../evaluation/EvaluationGraph.tsx'
import { MoveList } from '../move-list/MoveList.tsx'
import { LazyOpeningLabel } from '../openings/LazyOpeningLabel.tsx'
import { MoveTools } from '../move-list/MoveTools.tsx'
import { EngineSection } from './EngineSection.tsx'
import { Section } from './Section.tsx'

function GameTitle() {
  const headers = useGame((state) => state.game.headers)
  const { White, Black, Event, Result } = headers
  const named = [White, Black].some((name) => name && name !== '?')
  if (!named) return null
  const details = [Event, Result].filter((part) => part && !/^[?*]+$/.test(part)).join(', ')
  return (
    <div className="shrink-0 px-4 pb-2 tablet-portrait:hidden">
      <p className="truncate font-semibold">{`${White ?? '?'} – ${Black ?? '?'}`}</p>
      {details && <p className="truncate text-muted">{details}</p>}
    </div>
  )
}

function PositionStatus() {
  const { text, checkmate } = useCurrentPosition().status
  return (
    <span
      role="status"
      className={checkmate ? 'rounded-sm bg-[#b3261e] px-2 py-1 font-bold text-white' : undefined}
    >
      {text}
    </span>
  )
}

export function AnalysisPanel() {
  return (
    <aside
      id="analysis-panel"
      aria-label="Analysis"
      className="flex min-h-0 flex-col overflow-y-auto rounded-lg border border-line bg-surface tablet-portrait:flex-row"
    >
      <EngineSection />
      <Section title="Moves" aside={<PositionStatus />} fill>
        <GameTitle />
        <LazyOpeningLabel />
        <MoveList />
        <MoveTools />
        <div className="flex shrink-0 flex-wrap gap-2 border-t border-line px-4 py-3">
          <CopyButton
            subject="FEN"
            getText={() => {
              const { game, currentId } = useGame.getState()
              return getNode(game, currentId).fen
            }}
          />
          <CopyButton
            subject="PGN"
            getText={() => toPgn(useGame.getState().game)}
            onCopied={() => track('pgn_exported', { export_status: 'complete', export_type: 'copy', game_count_bucket: gameBucket(1) })}
          />
          <Button
            icon={Download}
            className="tablet-portrait:px-2"
            onClick={() => {
              const { game } = useGame.getState()
              downloadText(pgnFileName(game.headers), toPgn(game), PGN_TYPE)
              track('pgn_exported', { export_status: 'complete', export_type: 'download', game_count_bucket: gameBucket(1) })
            }}
          >
            <span className="tablet-portrait:sr-only">Download PGN</span>
          </Button>
        </div>
      </Section>
      <EvaluationGraph />
    </aside>
  )
}
