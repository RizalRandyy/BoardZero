import { RotateCw, ScanSearch, SkipBack, SkipForward, Square } from 'lucide-react'
import { useState } from 'react'
import { moveBucket } from '../../analytics/events.ts'
import { reviewStarted } from '../../analytics/usage.ts'
import { mainLineAncestor } from '../../chess/game.ts'
import type { GameReview } from '../../hooks/useGameReview.ts'
import { useEngine } from '../../stores/engine.ts'
import { REVIEW_SPEEDS, usePreferences } from '../../stores/preferences.ts'
import { Section } from '../analysis/Section.tsx'
import { useGame } from '../../stores/game.ts'
import { Button, IconButton } from '../common/Button.tsx'
import { SegmentedControl } from '../common/SegmentedControl.tsx'
import { GraphView } from '../evaluation/EvaluationGraph.tsx'
import { MoveList } from '../move-list/MoveList.tsx'
import { MethodButton } from './MethodDialog.tsx'
import { MoveExplanation } from './MoveExplanation.tsx'
import { ReviewSummary } from './ReviewSummary.tsx'

const { stop } = useEngine.getState()
const { goTo } = useGame.getState()

const SPEED_NAMES = { fast: 'Fast', standard: 'Standard', deep: 'Deep' } as const

/** Starts a review and shows its progress. Hidden once there is nothing left to do. */
function ReviewControls({ review }: { review: GameReview }) {
  const batch = useEngine((state) => state.batch)
  const status = useEngine((state) => state.status)
  const error = useEngine((state) => state.error)
  const speed = usePreferences((state) => state.reviewSpeed)
  const update = usePreferences((state) => state.update)

  if (review.moveCount === 0) {
    return (
      <p className="p-4 leading-6 text-muted">
        Import a game, or play the moves on the board. Stockfish then judges every move and explains where each side
        gained or lost ground.
      </p>
    )
  }
  if (batch) {
    return (
      <div className="border-b border-line p-4">
        <p className="mb-2 flex justify-between gap-2 font-medium">
          {status === 'loading' ? 'Loading engine…' : 'Reviewing the game…'}
          <span className="text-muted tabular-nums">{`${batch.done} of ${batch.total}`}</span>
        </p>
        <div className="flex items-center gap-3">
          <progress
            aria-label="Reviewed positions"
            value={batch.done}
            max={batch.total}
            className="h-2 min-w-0 flex-1 accent-accent"
          />
          <Button icon={Square} onClick={stop}>
            Stop
          </Button>
        </div>
      </div>
    )
  }
  const started = review.moves.size > 0
  return (
    <div className="border-b border-line p-4">
      {status === 'error' && (
        <div role="alert" className="mb-3">
          <p className="font-semibold text-danger">Stockfish isn’t running</p>
          <p className="mt-1 text-muted">{error}</p>
        </div>
      )}
      <SegmentedControl
        label="Review speed"
        value={speed}
        options={REVIEW_SPEEDS.map((value) => ({ value, label: SPEED_NAMES[value] }))}
        onChange={(reviewSpeed) => update({ reviewSpeed })}
      />
      {review.open > 0 && (
        <Button
          variant="primary"
          icon={status === 'error' ? RotateCw : ScanSearch}
          className="mt-3 w-full"
          onClick={() => {
            review.start()
            reviewStarted({ review_speed: speed, move_count_bucket: moveBucket(review.moveCount) })
          }}
        >
          {review.complete ? 'Review again, deeper' : started ? 'Continue review' : 'Review game'}
        </Button>
      )}
    </div>
  )
}

/** Steps from one key moment to the next, wherever the board is now. */
function KeyMomentButtons({ review }: { review: GameReview }) {
  const currentId = useGame((state) => state.preview?.returnTo ?? mainLineAncestor(state.game, state.currentId))
  const order = review.points.map(({ id }) => id)
  const current = order.indexOf(currentId)
  const key = review.summary?.key ?? []
  const previous = key.findLast(({ id }) => order.indexOf(id) < current)
  const next = key.find(({ id }) => order.indexOf(id) > current)
  return (
    <div role="toolbar" aria-label="Review navigation" className="flex items-center border-b border-line pr-4 pl-1.5">
      <IconButton
        icon={SkipBack}
        label="Previous key moment"
        disabled={!previous}
        onClick={() => previous && goTo(previous.id)}
      />
      <IconButton
        icon={SkipForward}
        label="Next key moment"
        disabled={!next}
        onClick={() => next && goTo(next.id)}
        className="mr-auto"
      />
      <MethodButton />
    </div>
  )
}

export function ReviewPanel({ review }: { review: GameReview }) {
  const [tab, setTab] = useState<'summary' | 'moves'>('summary')
  const { summary } = review
  const shown = summary ? tab : 'moves'

  return (
    <aside
      id="analysis-panel"
      aria-label="Game review"
      className="flex min-h-0 flex-col overflow-y-auto rounded-lg border border-line bg-surface tablet-portrait:flex-row"
    >
      <div className="flex shrink-0 flex-col md:grow tablet-portrait:min-w-0 tablet-portrait:shrink tablet-portrait:grow-3 tablet-portrait:basis-0 tablet-portrait:overflow-y-auto tablet-portrait:border-r tablet-portrait:border-line">
        {(!summary || review.open > 0) && <ReviewControls review={review} />}
        {summary && (
          <div className="border-b border-line p-2">
            <SegmentedControl
              label="Review view"
              value={shown}
              options={[
                { value: 'summary', label: 'Summary' },
                { value: 'moves', label: 'Moves' },
              ]}
              onChange={setTab}
            />
          </div>
        )}
        {summary && shown === 'summary' ? (
          <ReviewSummary review={review} summary={summary} onInspect={() => setTab('moves')} />
        ) : (
          review.moveCount > 0 && (
            <>
              {summary && <KeyMomentButtons review={review} />}
              {review.moves.size > 0 && <MoveExplanation moves={review.moves} />}
              <div className="flex flex-col pt-3 md:grow md:shrink-0">
                <MoveList categories={review.categories} />
              </div>
            </>
          )
        )}
      </div>
      {review.moves.size > 0 && (
        <div className="shrink-0 border-t border-line tablet-portrait:min-w-0 tablet-portrait:grow-2 tablet-portrait:basis-0 tablet-portrait:border-t-0">
          <Section title="Evaluation graph">
            <div className="px-4 pb-4">
              <GraphView points={review.points} />
            </div>
          </Section>
        </div>
      )}
    </aside>
  )
}
