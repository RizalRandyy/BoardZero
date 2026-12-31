import type { ReactNode } from 'react'
import { getNode, isOnMainLine, positionKey, ROOT_ID } from '../../chess/game.ts'
import type { LineStep } from '../../chess/notation.ts'
import { formatScore } from '../../engine/score.ts'
import { percent } from '../../review/categories.ts'
import { categoryRule, explain, headline } from '../../review/explain.ts'
import type { MoveReview } from '../../review/review.ts'
import { useGame } from '../../stores/game.ts'
import { useReview } from '../../stores/review.ts'
import { LineRow, PreviewBar } from '../analysis/EngineLines.tsx'
import { CategoryIcon } from './CategoryIcon.tsx'

const { goTo, startAlternative, startPreview } = useGame.getState()

function Lines({ review }: { review: MoveReview }) {
  const game = useGame((state) => state.game)
  const results = useReview((state) => state.results)
  const node = getNode(game, review.id)
  const parent = getNode(game, node.parentId ?? ROOT_ID)
  const better = results.get(positionKey(game, parent.id))?.analysis.lines[0]
  const reply = results.get(positionKey(game, node.id))?.analysis.lines[0]

  const showReply = (steps: readonly LineStep[], index: number) => {
    // A preview of the better move left the board one move earlier.
    goTo(node.id)
    startPreview(steps, index)
  }
  const rows: ReactNode[] = []
  if (better && !review.isBest) {
    rows.push(
      <LineRow
        key="better"
        name="Better"
        fen={parent.fen}
        line={better}
        onSelect={(steps, index) => startAlternative(node.id, steps, index)}
      />,
    )
  }
  if (reply) rows.push(<LineRow key="reply" name="Then" fen={node.fen} line={reply} onSelect={showReply} />)
  return rows.length > 0 ? <ol aria-label="Suggested lines">{rows}</ol> : null
}

/** Both evaluations, from White's point of view like every score, and the mover's own chances. */
function BeforeAndAfter({ review }: { review: MoveReview }) {
  const after = review.scoreAfter ? formatScore(review.scoreAfter) : review.result?.replace('1/2-1/2', '½–½')
  const items = [
    ['Before', formatScore(review.scoreBefore)],
    ['After', after],
    [review.color === 'w' ? 'White loses' : 'Black loses', percent(review.loss)],
  ]
  return (
    <dl aria-label="Evaluation" className="flex gap-5 border-t border-line px-4 py-2 tabular-nums">
      {items.map(([name, value]) => (
        <div key={name} className="flex gap-1.5">
          <dt className="text-muted">{name}</dt>
          <dd className="font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Why the current move got its category, and what to play instead. */
export function MoveExplanation({ moves }: { moves: ReadonlyMap<number, MoveReview> }) {
  // While a better move is previewed, the board stands one move earlier than the move it replaces.
  const id = useGame((state) => state.preview?.returnTo ?? state.currentId)
  const inGame = useGame((state) => isOnMainLine(state.game, id))
  const review = moves.get(id)

  let content: ReactNode
  if (review) {
    content = (
      <>
        <div className="flex gap-3 px-4 pt-3 pb-3">
          <CategoryIcon category={review.category} className="size-7" />
          <div className="min-w-0 leading-5">
            <h3 className="text-base font-bold">{headline(review)}</h3>
            {explain(review).map((sentence) => (
              <p key={sentence} className="mt-1">
                {sentence}
              </p>
            ))}
            <p className="mt-1.5 text-xs text-muted">{categoryRule(review)}</p>
          </div>
        </div>
        <BeforeAndAfter review={review} />
        <Lines review={review} />
      </>
    )
  } else {
    const message = !inGame
      ? 'This move is a variation. The review covers the main line.'
      : id === ROOT_ID
        ? 'Step to a move to see how it was judged and why.'
        : 'This move hasn’t been reviewed yet.'
    content = <p className="px-4 py-3 text-muted">{message}</p>
  }
  return (
    <section aria-label="Move explanation" className="shrink-0 border-b border-line md:min-h-36">
      {content}
      <PreviewBar />
    </section>
  )
}
