import type { Game } from '../chess/game.ts'
import { toPgn } from '../chess/pgn.ts'
import type { Score } from '../engine/score.ts'
import { CATEGORY_INFO, type Category } from './categories.ts'
import type { MoveReview } from './review.ts'

/** The standard glyph for a category, where PGN has one. */
const GLYPHS: Partial<Record<Category, number>> = {
  brilliant: 3, great: 1, inaccuracy: 6, mistake: 2, missedWin: 2, blunder: 4,
}
const isJudgement = (nag: number) => nag >= 1 && nag <= 6

/** The [%eval] command that other chess programs read: pawns or moves to mate, from White's point of view. */
const evalCommand = ({ type, value }: Score) => `[%eval ${type === 'mate' ? `#${value}` : (value / 100).toFixed(2)}]`

/** The game with the review written into it. The player's own comments and glyphs are kept. */
export function toReviewedPgn(game: Game, moves: ReadonlyMap<number, MoveReview>, headers: Readonly<Record<string, string>>): string {
  return toPgn(game, {
    headers: { ...headers, Annotator: 'BoardZero' },
    annotate: ({ id, nags, comment }) => {
      const review = moves.get(id)
      if (!review) return { nags: [], comment: '' }
      const glyph = GLYPHS[review.category]
      const text = glyph === undefined ? '' : `${CATEGORY_INFO[review.category].name}.${review.isBest ? '' : ` ${review.best.san} was best.`}`
      return {
        nags: glyph === undefined || nags.some(isJudgement) ? [] : [glyph],
        comment: [review.scoreAfter && !comment.includes('[%eval') ? evalCommand(review.scoreAfter) : '', text].filter(Boolean).join(' '),
      }
    },
  })
}
