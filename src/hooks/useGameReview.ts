import { useMemo } from 'react'
import { bookLength } from '../chess/openings.ts'
import { endOfLine, getNode, ROOT_ID, type GameNode } from '../chess/game.ts'
import type { Category } from '../review/categories.ts'
import { keyMoments, reviewMove, summarize, type Evaluated, type GameResult, type MoveReview, type SideSummary } from '../review/review.ts'
import { useGame } from '../stores/game.ts'
import { usePreferences } from '../stores/preferences.ts'
import { REVIEW_LIMITS, useReview } from '../stores/review.ts'
import { whiteShare } from '../engine/score.ts'
import { linePositions, RESULT_SHARE, SWING, type LinePoint } from './useLineEvaluations.ts'

export interface GameReview {
  moveCount: number
  /** Reviewed moves of the main line, by node id. */
  moves: ReadonlyMap<number, MoveReview>
  categories: ReadonlyMap<number, Category>
  points: readonly LinePoint[]
  /** True once every position of the main line has a result. */
  complete: boolean
  /** Summaries wait for the complete review, because totals of half a game mislead. */
  summary: { white: SideSummary; black: SideSummary; key: readonly MoveReview[] } | null
  /** Positions without a result at the chosen speed. */
  open: number
  start: () => void
}

interface CacheEntry {
  before: Evaluated
  after: Evaluated | null
  result: GameResult | null
  inBook: boolean
  review: MoveReview | null
}

/** Judging a move takes a few milliseconds, and a running review updates with every position. */
const cache = new WeakMap<GameNode, CacheEntry>()

function cachedReview(
  parent: GameNode,
  node: GameNode,
  { before, after, result, inBook }: Omit<CacheEntry, 'review'>,
) {
  const hit = cache.get(node)
  if (hit && hit.before === before && hit.after === after && hit.result === result && hit.inBook === inBook) return hit.review
  const review = reviewMove(parent, node, before, after, result, inBook)
  cache.set(node, { before, after, result, inBook, review })
  return review
}

/** Reviews the main line of the current game from the results so far. */
export function useGameReview(): GameReview {
  const game = useGame((state) => state.game)
  const results = useReview((state) => state.results)
  const speed = usePreferences((state) => state.reviewSpeed)
  const positions = useMemo(() => linePositions(game, endOfLine(game, ROOT_ID)), [game])

  return useMemo(() => {
    const analyses = positions.map(({ target }) => results.get(target.key)?.analysis ?? null)
    const inBook = bookLength(positions.map(({ target }) => target.fen))
    const list: MoveReview[] = []
    positions.forEach(({ id, result }, index) => {
      const before = analyses[index - 1]
      if (index === 0 || !before) return
      const review = cachedReview(getNode(game, positions[index - 1]!.id), getNode(game, id), {
        before,
        after: analyses[index] ?? null,
        result,
        inBook: index <= inBook,
      })
      if (review) list.push(review)
    })
    const moves = new Map(list.map((review) => [review.id, review]))
    const targets = positions.filter(({ result }) => !result).map(({ target }) => target)
    const complete = positions.length > 1 && list.length === positions.length - 1
    const depth = REVIEW_LIMITS[speed].depth
    return {
      moveCount: positions.length - 1,
      moves,
      categories: new Map(list.map(({ id, category }) => [id, category])),
      points: positions.map((position, index) => {
        const score = analyses[index]?.lines[0]?.score ?? null
        const loss = moves.get(position.id)?.loss ?? 0
        return {
          ...position,
          score,
          share: position.result ? RESULT_SHARE[position.result] : score && whiteShare(score),
          swing: loss >= SWING ? loss : null,
        }
      }),
      complete,
      summary: complete ? { white: summarize(list, 'w'), black: summarize(list, 'b'), key: keyMoments(list) } : null,
      open: targets.filter(({ key }) => (results.get(key)?.requested ?? 0) < depth).length,
      start: () => useReview.getState().start(game, targets, speed),
    }
  }, [game, positions, results, speed])
}
