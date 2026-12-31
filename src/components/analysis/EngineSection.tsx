import { RotateCw, SlidersHorizontal, Square, Zap } from 'lucide-react'
import { useMemo, useState } from 'react'
import { engineCancelled, engineStarted } from '../../analytics/usage.ts'
import { playLine } from '../../chess/notation.ts'
import { ENGINE_NAME } from '../../engine/stockfish.ts'
import { formatScore } from '../../engine/score.ts'
import { useEngineSettings } from '../../hooks/useAutoAnalysis.ts'
import { useCurrentPosition } from '../../hooks/useCurrentPosition.ts'
import { bestAnalysis, useEngine } from '../../stores/engine.ts'
import { usePreferences } from '../../stores/preferences.ts'
import { Button, IconButton } from '../common/Button.tsx'
import { EngineLines, PreviewBar } from './EngineLines.tsx'
import { EngineSettingsFields } from './EngineSettingsFields.tsx'
import { Section } from './Section.tsx'

const { analyze, stop } = useEngine.getState()

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })

export function EngineSection() {
  const [showSettings, setShowSettings] = useState(false)
  const { target, status: position } = useCurrentPosition()
  const settings = useEngineSettings()
  const status = useEngine((state) => state.status)
  const error = useEngine((state) => state.error)
  const batch = useEngine((state) => state.batch)
  // Results of any other position must never appear next to this one.
  const analysis = useEngine((state) => bestAnalysis(state, target.key))
  const auto = usePreferences((state) => state.engineAuto)

  const finished = position.result !== null
  const running = status === 'loading' || status === 'searching'
  const lines = analysis?.lines ?? []
  const best = lines[0]
  const bestSan = useMemo(() => (best ? playLine(target.fen, best.pv, 1)[0]?.move.san : undefined), [best, target.fen])
  const depth = analysis?.depth ?? 0
  const analyzeNow = () => {
    analyze(target, settings, true)
    engineStarted('manual')
  }
  const stopNow = () => {
    engineCancelled()
    stop()
  }
  const goal = settings.limit.type === 'depth' ? ` of ${settings.limit.depth}` : ''

  let aside = auto ? '' : 'Automatic analysis off'
  if (status === 'error') aside = 'Stopped working'
  else if (batch) aside = `Analyzing game, ${batch.done} of ${batch.total}`
  else if (finished) aside = 'Game over'
  else if (status === 'loading') aside = 'Loading…'
  else if (status === 'searching') aside = depth > 0 ? `Depth ${depth}${goal}` : 'Calculating…'
  else if (analysis) aside = status === 'done' ? `Depth ${depth}, done` : `Depth ${depth}, stopped`

  return (
    <Section title="Engine" aside={aside}>
      {status === 'error' ? (
        <div role="alert" className="px-4 pb-4">
          <p className="font-semibold text-danger">Stockfish isn’t running</p>
          <p className="mt-1 mb-3 text-muted">{error}</p>
          <Button icon={RotateCw} onClick={analyzeNow}>
            Restart engine
          </Button>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-3 px-4 pb-3 tablet-portrait:flex-wrap tablet-portrait:gap-y-1">
            <p
              data-testid="evaluation"
              aria-label={best ? `Evaluation ${formatScore(best.score)}` : 'No evaluation yet'}
              className={`min-w-20 text-3xl tablet-portrait:mr-auto tablet-portrait:text-2xl font-bold tabular-nums ${best ? '' : 'text-muted'}`}
            >
              {best ? formatScore(best.score) : finished ? (position.result ?? '').replace('1/2-1/2', '½–½') : '–'}
            </p>
            <div className="min-w-0 flex-1 leading-5 tablet-portrait:order-last tablet-portrait:basis-full">
              {finished ? (
                <p className="text-muted">Nothing left to analyze here.</p>
              ) : (
                <>
                  <p className="truncate">
                    Best move <strong data-testid="best-move">{bestSan ?? '–'}</strong>
                  </p>
                  <p className="truncate text-xs text-muted tabular-nums">
                    {analysis
                      ? `${compact.format(analysis.nodes)} nodes, ${compact.format(analysis.nodesPerSecond)}/s`
                      : ENGINE_NAME}
                  </p>
                </>
              )}
            </div>
            {!finished && (
              <IconButton
                icon={running ? Square : Zap}
                label={running ? 'Stop analysis' : analysis ? 'Analyze again' : 'Analyze position'}
                onClick={running ? stopNow : analyzeNow}
              />
            )}
            <IconButton
              icon={SlidersHorizontal}
              label="Engine settings"
              aria-expanded={showSettings}
              onClick={() => setShowSettings(!showSettings)}
              className="-ml-3 aria-expanded:bg-raised aria-expanded:text-ink"
            />
          </div>
          {!finished && (auto || analysis || running) && (
            <EngineLines fen={target.fen} lines={lines} rows={settings.multiPv} />
          )}
          <PreviewBar />
          {showSettings && (
            <div className="divide-y divide-line border-t border-line">
              <EngineSettingsFields />
            </div>
          )}
        </>
      )}
    </Section>
  )
}
