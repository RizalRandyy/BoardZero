import { CATEGORIES, CATEGORY_INFO, type Category } from '../../review/categories.ts'
import { Download } from 'lucide-react'
import { track } from '../../analytics/analytics.ts'
import { gameBucket } from '../../analytics/events.ts'
import { endOfLine, pathTo, ROOT_ID } from '../../chess/game.ts'
import { openingOf } from '../../chess/openings.ts'
import { toReviewedPgn } from '../../review/annotatedPgn.ts'
import { downloadText, PGN_TYPE, pgnFileName } from '../../utils/download.ts'
import { Button } from '../common/Button.tsx'
import type { GameReview } from '../../hooks/useGameReview.ts'
import type { MoveReview, SideSummary } from '../../review/review.ts'
import { useGame } from '../../stores/game.ts'
import { CategoryIcon } from './CategoryIcon.tsx'
import { MethodButton } from './MethodDialog.tsx'

function Accuracy({ side, name, summary }: { side: 'White' | 'Black'; name: string | undefined; summary: SideSummary }) {
  return (
    <div className="min-w-0 flex-1 rounded-md border border-line px-3 py-2">
      <p className="flex items-center gap-2 text-muted">
        <span
          aria-hidden
          className={`size-3 shrink-0 rounded-xs ring-1 ring-control ${side === 'White' ? 'bg-white' : 'bg-black'}`}
        />
        <span className="truncate">{name && name !== '?' ? name : side}</span>
      </p>
      <p
        data-testid={`accuracy-${side.toLowerCase()}`}
        aria-label={`${side} accuracy estimate`}
        className="text-3xl font-bold tabular-nums"
      >
        {summary.accuracy === null ? '–' : `${Math.round(summary.accuracy)}%`}
      </p>
    </div>
  )
}

const advice = ({ category, isBest, best }: MoveReview): string =>
  isBest ? (category === 'great' ? 'The only good move' : 'Best move') : category === 'brilliant' ? 'A sound sacrifice' : `Better: ${best.san}`

interface ReviewSummaryProps {
  review: GameReview
  summary: NonNullable<GameReview['summary']>
  /** Called after going to a move from here. */
  onInspect: () => void
}

export function ReviewSummary({ review, summary, onInspect }: ReviewSummaryProps) {
  const game = useGame((state) => state.game)
  const { headers } = game
  const opening = openingOf(pathTo(game, endOfLine(game, ROOT_ID)).map((node) => node.fen))
  const currentId = useGame((state) => state.currentId)

  const inspect = (id: number) => {
    useGame.getState().goTo(id)
    onInspect()
  }
  const count = (color: 'w' | 'b', category: Category) => {
    const matches = [...review.moves.values()].filter((move) => move.color === color && move.category === category)
    if (matches.length === 0) return <span className="text-muted">0</span>
    // Clicking again goes on to the next one, then starts over.
    const next = matches[(matches.findIndex((move) => move.id === currentId) + 1) % matches.length]!
    return (
      <button
        type="button"
        aria-label={`${color === 'w' ? 'White' : 'Black'}, ${CATEGORY_INFO[category].name}: ${matches.length}`}
        onClick={() => inspect(next.id)}
        className="min-w-9 rounded-sm font-bold hover:bg-raised pointer-coarse:min-h-9"
      >
        {matches.length}
      </button>
    )
  }

  return (
    <>
      <div className="px-4 pt-3 pb-3">
        {opening && (
          <p className="mb-3 leading-5">
            <span className="font-semibold text-muted tabular-nums">{opening.eco}</span> {opening.name}
          </p>
        )}
        <div className="flex gap-2">
          <Accuracy side="White" name={headers.White} summary={summary.white} />
          <Accuracy side="Black" name={headers.Black} summary={summary.black} />
        </div>
        <div className="mt-1 flex items-center justify-between gap-2">
          <p className="text-xs text-muted">Accuracy, estimated by BoardZero</p>
          <MethodButton />
        </div>
        <table className="w-full tabular-nums">
          <caption className="sr-only">Moves by category</caption>
          <thead className="sr-only">
            <tr>
              <th scope="col">Category</th>
              <th scope="col">White</th>
              <th scope="col">Black</th>
            </tr>
          </thead>
          <tbody>
            {CATEGORIES.map((category) => (
              <tr key={category} data-row={category}>
                <th scope="row" className="py-0.5 text-left font-normal">
                  <span className="flex items-center gap-2">
                    <CategoryIcon category={category} />
                    {CATEGORY_INFO[category].name}
                  </span>
                </th>
                <td className="w-14 text-center">{count('w', category)}</td>
                <td className="w-14 text-center">{count('b', category)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section aria-label="Key moments" className="border-t border-line px-4 py-3">
        <h3 className="font-semibold">Key moments</h3>
        {summary.key.length === 0 ? (
          <p className="mt-1 text-muted">No single move changed the winning chances by 10% or more.</p>
        ) : (
          <ul className="-mx-2 mt-1">
            {summary.key.map((move) => (
              <li key={move.id}>
                <button
                  type="button"
                  onClick={() => inspect(move.id)}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-left hover:bg-raised pointer-coarse:min-h-11"
                >
                  <CategoryIcon category={move.category} />
                  <span className="font-medium whitespace-nowrap tabular-nums">{move.label}</span>
                  <span className="sr-only">{CATEGORY_INFO[move.category].name}</span>
                  <span className="ml-auto truncate text-muted">{advice(move)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className="border-t border-line px-4 py-3">
        <Button
          icon={Download}
          onClick={() => {
            downloadText(
              pgnFileName(headers),
              toReviewedPgn(game, review.moves, opening ? { ECO: opening.eco, Opening: opening.name } : {}),
              PGN_TYPE,
            )
            track('pgn_exported', { export_status: 'complete', export_type: 'review', game_count_bucket: gameBucket(1) })
          }}
        >
          Download reviewed PGN
        </Button>
      </div>
    </>
  )
}
