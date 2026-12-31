export const CATEGORIES = [
  'brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'missedWin', 'blunder', 'forced',
] as const

export type Category = (typeof CATEGORIES)[number]

/**
 * Every number the review depends on. Losses and chances are parts of 1 on the winning-chances
 * scale. The descriptions below and in the app follow these values; docs/REVIEW_METHOD.md does not,
 * so update it as well.
 */
export const RULES = {
  /** Upper limits of the loss for each category; anything from `mistake` up is a blunder. */
  loss: { excellent: 0.02, good: 0.05, inaccuracy: 0.1, mistake: 0.15 },
  /** From this loss on, a move is judged by its loss even when it is in the opening book. */
  bookLoss: 0.1,
  /** How much better than the runner-up a move must be to count as the only good one. */
  onlyMoveGap: 0.1,
  /** A missed win starts from at least `from` and ends between `min` and `max`. */
  missedWin: { from: 0.85, min: 0.35, max: 0.7 },
  /** Points a sacrifice offers at least, the chances it must keep, and when winning is too easy for one. */
  sacrifice: { points: 2, keeps: 0.5, easyWin: 0.95 },
  /** Winning this many points at once is too obvious for a great move. */
  freePoints: 2,
  /** Loss at which the accuracy of a move falls to 1/e, about 37. */
  accuracyScale: 0.22,
} as const

export const percent = (part: number): string => `${Math.round(part * 100)}%`

const { loss, missedWin, sacrifice } = RULES

export const CATEGORY_INFO: Readonly<Record<Category, { name: string; rule: string }>> = {
  brilliant: {
    name: 'Brilliant',
    rule: `A best or nearly best move that offers at least ${sacrifice.points} points of material and keeps winning chances of ${percent(sacrifice.keeps)} or more, when no other move wins easily.`,
  },
  great: {
    name: 'Great',
    rule: `The engine’s first choice, when the second choice loses at least ${percent(RULES.onlyMoveGap)}. Recaptures and free pieces don’t count.`,
  },
  best: { name: 'Best', rule: 'The engine’s first choice, or checkmate.' },
  excellent: { name: 'Excellent', rule: `Loses less than ${percent(loss.excellent)}.` },
  good: { name: 'Good', rule: `Loses ${percent(loss.excellent)} to ${percent(loss.good)}.` },
  book: {
    name: 'Book',
    rule: `Part of a named opening, from the first move on, and loses less than ${percent(RULES.bookLoss)}.`,
  },
  inaccuracy: { name: 'Inaccuracy', rule: `Loses ${percent(loss.good)} to ${percent(loss.inaccuracy)}.` },
  mistake: { name: 'Mistake', rule: `Loses ${percent(loss.inaccuracy)} to ${percent(loss.mistake)}.` },
  missedWin: {
    name: 'Missed win',
    rule: `Loses ${percent(loss.inaccuracy)} or more from a winning position (at least ${percent(missedWin.from)}), ending roughly level (${percent(missedWin.min)} to ${percent(missedWin.max)}).`,
  },
  blunder: { name: 'Blunder', rule: `Loses ${percent(loss.mistake)} or more.` },
  forced: { name: 'Forced', rule: 'The only legal move. Not counted in the accuracy.' },
}
