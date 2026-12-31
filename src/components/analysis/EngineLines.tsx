import { ChevronDown, ListPlus, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { numberMoves, playLine, type LineStep } from '../../chess/notation.ts'
import { formatScore } from '../../engine/score.ts'
import type { EngineLine } from '../../stores/engine.ts'
import { useGame, type Preview } from '../../stores/game.ts'
import { Button } from '../common/Button.tsx'

const MAX_PLIES = 24

const { adoptPreview, endPreview, startPreview } = useGame.getState()

/** Steps of this line that the preview currently shows on the board. */
function previewedSteps(preview: Preview | null, line: EngineLine): number {
  if (!preview) return 0
  const same = preview.steps.slice(0, preview.index).every((step, index) => step.move.uci === line.pv[index])
  return same ? preview.index : 0
}

interface LineRowProps {
  fen: string
  line: EngineLine
  /** Tells lines apart when they start from different positions. */
  name?: string
  onSelect?: (steps: readonly LineStep[], index: number) => void
}

export function LineRow({ fen, line, name, onSelect = startPreview }: LineRowProps) {
  const [expanded, setExpanded] = useState(false)
  const active = useGame((state) => previewedSteps(state.preview, line))
  const steps = useMemo(() => playLine(fen, line.pv, MAX_PLIES), [fen, line.pv])
  const labels = useMemo(() => numberMoves(fen, steps.map((step) => step.move.san)), [fen, steps])
  const score = formatScore(line.score)

  return (
    <li aria-label={name} className="flex items-start gap-2 border-t border-line py-1 pr-2 pl-4">
      {name && <span className="mt-0.5 w-12 shrink-0 text-xs leading-5 text-muted">{name}</span>}
      <span
        className={`mt-0.5 w-13 shrink-0 rounded-sm py-0.5 text-center text-xs font-bold tabular-nums ${
          line.score.value >= 0 ? 'bg-eval-white text-[#18201b] ring-1 ring-line' : 'bg-eval-black text-white'
        }`}
      >
        {score}
      </span>
      <div
        data-testid="line-moves"
        className={`flex min-w-0 flex-1 flex-wrap overflow-hidden ${expanded ? '' : 'h-6 pointer-coarse:h-8'}`}
      >
        {labels.map((label, index) => (
          <button
            // Lines change many times a second; a stable key keeps a click on the button it started on.
            // oxlint-disable-next-line react/no-array-index-key
            key={index}
            type="button"
            aria-current={index === active - 1 ? 'step' : undefined}
            onClick={() => onSelect(steps, index + 1)}
            className="h-6 rounded-sm px-1 whitespace-nowrap -outline-offset-2 hover:bg-raised aria-[current]:bg-accent aria-[current]:text-on-accent pointer-coarse:h-8"
          >
            {label}
          </button>
        ))}
      </div>
      <button
        type="button"
        aria-label={expanded ? `Shorten line ${score}` : `Show full line ${score}`}
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
        className="grid size-6 shrink-0 place-items-center rounded-sm text-muted hover:bg-raised hover:text-ink pointer-coarse:size-8"
      >
        <ChevronDown aria-hidden size={14} className={`transition-transform ${expanded ? 'rotate-180' : ''}`} />
      </button>
    </li>
  )
}

export function EngineLines({ fen, lines, rows }: { fen: string; lines: readonly EngineLine[]; rows: number }) {
  return (
    // Reserving every row keeps the moves below from jumping as lines arrive.
    <ol aria-label="Engine lines" style={{ minHeight: `calc((var(--spacing) * 8 + 1px) * ${rows})` }}>
      {lines.map((line, index) => line && <LineRow key={index} fen={fen} line={line} />)}
    </ol>
  )
}

export function PreviewBar() {
  const preview = useGame((state) => state.preview)
  if (!preview) return null
  return (
    <div
      role="region"
      aria-label="Line preview"
      className="sticky bottom-0 shrink-0 border-t border-line bg-raised px-4 py-2.5 tablet-portrait:px-2 tablet-portrait:py-1.5"
    >
      <p className="tablet-portrait:sr-only">
        <strong className="font-semibold">Previewing an engine line.</strong>{' '}
        <span className="text-muted">Use the board arrows to step through it. Your game is unchanged.</span>
      </p>
      <div className="mt-2 flex flex-wrap gap-2 tablet-portrait:mt-0 tablet-portrait:gap-1">
        <Button variant="primary" icon={ListPlus} className="tablet-portrait:px-2" onClick={adoptPreview}>
          Add to game
        </Button>
        <Button variant="ghost" icon={X} className="tablet-portrait:px-2" onClick={endPreview}>
          Back to game
        </Button>
      </div>
    </div>
  )
}
