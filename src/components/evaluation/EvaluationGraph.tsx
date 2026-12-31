import { ChartSpline, Square } from 'lucide-react'
import { useMemo, useState, type PointerEvent } from 'react'
import { engineStarted } from '../../analytics/usage.ts'
import { formatScore } from '../../engine/score.ts'
import { percent } from '../../review/categories.ts'
import { BIG_SWING, SWING, useLineEvaluations, type LinePoint } from '../../hooks/useLineEvaluations.ts'
import { useEngine } from '../../stores/engine.ts'
import { useGame } from '../../stores/game.ts'
import { Section } from '../analysis/Section.tsx'
import { Button } from '../common/Button.tsx'

const { analyzeAll, stop } = useEngine.getState()

const valueOf = (point: LinePoint): string =>
  point.result ? point.result.replace('1/2-1/2', '½–½') : point.score ? formatScore(point.score) : 'not analyzed'

/** Runs of neighboring positions that all have a value. Gaps between them stay empty. */
function knownRuns(points: readonly LinePoint[]): { start: number; shares: number[] }[] {
  const runs: { start: number; shares: number[] }[] = []
  let open = false
  points.forEach(({ share }, index) => {
    if (share === null) open = false
    else if (open) runs.at(-1)!.shares.push(share)
    else {
      runs.push({ start: index, shares: [share] })
      open = true
    }
  })
  return runs
}

function Plot({ points }: { points: readonly LinePoint[] }) {
  const currentId = useGame((state) => state.currentId)
  const goTo = useGame((state) => state.goTo)
  const [hover, setHover] = useState<number | null>(null)
  const steps = Math.max(points.length - 1, 1)
  const x = (index: number) => (index / steps) * 100
  const current = points.findIndex((point) => point.id === currentId)
  const shown = points[hover ?? current]
  const runs = useMemo(() => knownRuns(points), [points])

  const indexAt = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    return Math.min(steps, Math.max(0, Math.round(((event.clientX - box.left) / box.width) * steps)))
  }

  return (
    <>
      <p data-testid="graph-readout" className="mb-1.5 flex justify-between gap-2 tabular-nums">
        <span className="truncate font-medium">{shown?.label ?? 'Variation'}</span>
        <span className="shrink-0 text-muted">{shown && valueOf(shown)}</span>
      </p>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Evaluation by move"
        aria-valuemin={0}
        aria-valuemax={points.length - 1}
        aria-valuenow={Math.max(current, 0)}
        aria-valuetext={points[current] && `${points[current].label}, ${valueOf(points[current])}`}
        onPointerMove={(event) => {
          if (event.pointerType === 'mouse') setHover(indexAt(event))
        }}
        onPointerLeave={() => setHover(null)}
        onPointerUp={(event) => {
          const point = points[indexAt(event)]
          if (point) goTo(point.id)
        }}
        className="relative h-20 cursor-pointer touch-pan-y rounded-sm bg-[repeating-linear-gradient(135deg,var(--bz-raised)_0_6px,var(--bz-surface)_6px_12px)] ring-1 ring-line tablet-portrait:h-28"
      >
        <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full">
          {runs.map(({ start, shares }) => {
            const from = x(start)
            const to = x(start + shares.length - 1)
            const line = shares.map((share, offset) => `${x(start + offset)},${(1 - share) * 100}`).join(' ')
            return (
              <g key={start} data-run={shares.length}>
                <rect x={from} width={to - from} height="100" className="fill-eval-black" />
                <polygon points={`${from},100 ${line} ${to},100`} className="fill-eval-white" />
                <polyline
                  points={line}
                  fill="none"
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                  className="stroke-[#8a968e]"
                />
              </g>
            )
          })}
          <line x1="0" x2="100" y1="50" y2="50" vectorEffect="non-scaling-stroke" className="stroke-[#8a968e]/60" />
        </svg>
        {[hover, current].map(
          (index, kind) =>
            index !== null &&
            index >= 0 && (
              <span
                key={kind === 0 ? 'hover' : 'current'}
                aria-hidden
                className={`absolute inset-y-0 w-0.5 -translate-x-1/2 ${kind === 0 ? 'bg-[#8a968e]' : 'bg-accent'}`}
                style={{ left: `${x(index)}%` }}
              />
            ),
        )}
        {points.map(({ id, share, swing }, index) => {
          if (share === null) return null
          // A lone point has no line to belong to, so it gets a small mark of its own.
          const alone = (points[index - 1]?.share ?? null) === null && (points[index + 1]?.share ?? null) === null
          if (swing === null && !alone) return null
          const big = swing !== null && swing >= BIG_SWING
          return (
            <span
              key={id}
              aria-hidden
              data-swing={swing === null ? undefined : big ? 'big' : 'small'}
              className={`absolute -translate-1/2 rounded-full ring-2 ring-surface ${
                swing === null ? 'size-1.5 bg-control' : big ? 'size-2.5 bg-[#d03b3b]' : 'size-2 bg-[#c98500]'
              }`}
              style={{ left: `${x(index)}%`, top: `${(1 - share) * 100}%` }}
            />
          )
        })}
      </div>
    </>
  )
}

/** The graph with its legend, for any list of positions. */
export function GraphView({ points }: { points: readonly LinePoint[] }) {
  return (
    <>
      <Plot points={points} />
      {points.some((point) => point.swing !== null) && (
        <p className="mt-2 flex flex-wrap gap-x-4 text-xs text-muted">
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-2 rounded-full bg-[#c98500]" />
            Chances drop {percent(SWING)}+
          </span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-full bg-[#d03b3b]" />
            {percent(BIG_SWING)}+
          </span>
        </p>
      )}
    </>
  )
}

export function EvaluationGraph() {
  const points = useLineEvaluations()
  const batch = useEngine((state) => state.batch)
  const missing = points.filter((point) => point.share === null)

  let content = <p className="text-muted">Play or import a game to see how the evaluation changes.</p>
  if (points.length > 1) {
    content = (
      <>
        <GraphView points={points} />
        {batch ? (
          <div className="mt-3 flex items-center gap-3">
            <progress
              aria-label="Analyzed positions"
              value={batch.done}
              max={batch.total}
              className="h-2 min-w-0 flex-1 accent-accent"
            />
            <span className="text-xs text-muted tabular-nums">{`${batch.done} of ${batch.total}`}</span>
            <Button icon={Square} onClick={stop}>
              Stop
            </Button>
          </div>
        ) : (
          missing.length > 0 && (
            <Button
              icon={ChartSpline}
              className="mt-3"
              onClick={() => {
                analyzeAll(points.filter((point) => !point.result).map((point) => point.target))
                engineStarted('line')
              }}
            >
              {missing.length === 1 ? 'Analyze 1 missing move' : `Analyze ${missing.length} missing moves`}
            </Button>
          )
        )}
      </>
    )
  }

  return (
    <Section
      title="Evaluation graph"
      aside={
        points.length > 1 &&
        missing.length > 0 && (
          <>
            {points.length - missing.length} of {points.length}
            <span className="tablet-portrait:sr-only"> positions</span>
          </>
        )
      }
    >
      <div className="px-4 pb-4">{content}</div>
    </Section>
  )
}
