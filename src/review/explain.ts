import { PIECE_NAME, PIECE_VALUE } from '../chess/exchange.ts'
import { formatScore, type Score } from '../engine/score.ts'
import { CATEGORY_INFO, percent, RULES } from './categories.ts'
import { matesFor, type MoveReview } from './review.ts'

const PHRASES: Readonly<Record<MoveReview['category'], string>> = {
  brilliant: 'is brilliant',
  great: 'is a great move',
  best: 'is the best move',
  excellent: 'is excellent',
  good: 'is good',
  book: 'is a book move',
  inaccuracy: 'is an inaccuracy',
  mistake: 'is a mistake',
  missedWin: 'misses a win',
  blunder: 'is a blunder',
  forced: 'is forced',
}

export const headline = ({ san, category }: MoveReview): string => `${san} ${PHRASES[category]}`

const mateIn = (score: Score) => (Math.abs(score.value) === 1 ? 'mate in 1' : `mate in ${Math.abs(score.value)}`)

/** Why a move got its category. Every sentence restates something the engine or the rules established. */
export function explain(move: MoveReview): string[] {
  const { category, color, before, after, scoreBefore, scoreAfter, best, second, sacrifice, reply, result } = move
  const [player, opponent] = color === 'w' ? ['White', 'Black'] : ['Black', 'White']
  const opponentColor = color === 'w' ? 'b' : 'w'
  const text: string[] = []

  if (category === 'forced') return ['It was the only legal move, so it doesn’t count toward the accuracy.']
  if (result && result !== '1/2-1/2') return ['Checkmate. Nothing is better than that.']

  if (category === 'book') text.push('It follows a named opening.')
  if (sacrifice && category === 'brilliant') {
    text.push(
      `It offers the ${PIECE_NAME[sacrifice.piece]} on ${sacrifice.square}, and ${player} still stands at ${percent(after)} after the best reply.`,
    )
  }
  if (category === 'great' && second) {
    text.push(`It was the only move that holds the evaluation. The next best, ${second.san}, drops ${player}’s winning chances from ${percent(before)} to ${percent(second.chances)}.`)
  }
  if (move.isBest) {
    if (category === 'best') text.push('It matches the engine’s first choice.')
    if (matesFor(color, scoreBefore)) text.push(`It keeps a forced ${mateIn(scoreBefore)}.`)
    return text
  }

  if (result === '1/2-1/2') {
    text.push(`It ends the game in a draw. ${player}’s winning chances were ${percent(before)}.`)
  } else if (scoreAfter) {
    text.push(
      percent(before) === percent(after)
        ? `${player}’s winning chances stay at ${percent(after)} (${formatScore(scoreBefore)} to ${formatScore(scoreAfter)}).`
        : `${player}’s winning chances go from ${percent(before)} to ${percent(after)} (${formatScore(scoreBefore)} to ${formatScore(scoreAfter)}).`,
    )
  }

  if (matesFor(color, scoreBefore) && !matesFor(color, scoreAfter)) {
    text.push(`${player} had a forced ${mateIn(scoreBefore)}, starting with ${best.san}.`)
  }
  if (matesFor(opponentColor, scoreAfter) && !matesFor(opponentColor, scoreBefore)) {
    text.push(`${opponent} now has a forced ${mateIn(scoreAfter!)}, starting with ${reply?.san ?? 'the best reply'}.`)
  } else if (move.loss >= RULES.loss.good && reply) {
    text.push(
      reply.captures && reply.gain >= 1
        ? `It allows ${reply.san}, which wins ${reply.gain >= PIECE_VALUE[reply.captures] ? `the ${PIECE_NAME[reply.captures]} on ${reply.square}` : 'material'}.`
        : `The strongest reply is ${reply.san}.`,
    )
  }
  if (move.loss >= RULES.loss.excellent && !matesFor(color, scoreBefore)) {
    text.push(
      move.bestGain >= 1
        ? `${best.san} was better and would have won material (${formatScore(best.score)}).`
        : `${best.san} was better (${formatScore(best.score)}).`,
    )
  }
  if (category === 'missedWin') text.push(`${player} was winning before this move and no longer is.`)
  return text
}

export const categoryRule = ({ category }: MoveReview): string => CATEGORY_INFO[category].rule
