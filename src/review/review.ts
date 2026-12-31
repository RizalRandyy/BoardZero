import type { Color, Move } from 'chess.js'
import { exchangeGain, findSacrifice, type Sacrifice } from '../chess/exchange.ts'
import type { GameNode } from '../chess/game.ts'
import { numberMoves, playLine } from '../chess/notation.ts'
import { legalMoves, turnOf } from '../chess/position.ts'
import { winningChances, type Score } from '../engine/score.ts'
import { CATEGORIES, RULES, type Category } from './categories.ts'

export type GameResult = '1-0' | '0-1' | '1/2-1/2'

/** What the engine said about one position. Lines are sorted, best first. */
export interface Evaluated {
  lines: readonly { score: Score; pv: readonly string[]; depth: number }[]
}

export interface MoveReview {
  id: number
  /** "9... b5" */
  label: string
  san: string
  color: Color
  category: Category
  /** Winning chances of the player who moved, from 0 to 1. */
  before: number
  after: number
  /** Chances given away. Always 0 for the engine's own choice. */
  loss: number
  scoreBefore: Score
  /** Null when the move ended the game. */
  scoreAfter: Score | null
  result: GameResult | null
  isBest: boolean
  /** The engine's first choice in this position. */
  best: { san: string; uci: string; score: Score }
  /** The engine's second choice, when the position has one. */
  second: { san: string; chances: number } | null
  sacrifice: Sacrifice | null
  /** The opponent's strongest reply. */
  reply: { san: string; captures: Move['captured'] | null; square: string; gain: number; mate: boolean } | null
  /** Points the best move would have won, when it was a capture that pays. */
  bestGain: number
}

const chancesFor = (color: Color, white: number) => (color === 'w' ? white : 1 - white)
const RESULT_CHANCES: Readonly<Record<GameResult, number>> = { '1-0': 1, '0-1': 0, '1/2-1/2': 0.5 }

const inputOf = (uci: string) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), ...(uci[4] && { promotion: uci[4] }) })

/** True when the evaluation is a forced mate for this player. */
export function matesFor(color: Color, score: Score | null): boolean {
  return score?.type === 'mate' && score.value > 0 === (color === 'w')
}

function categoryOfLoss(loss: number, before: number, after: number): Category {
  const { loss: limit, missedWin } = RULES
  const level = after >= missedWin.min && after < missedWin.max
  if (loss >= limit.inaccuracy && before >= missedWin.from && level) return 'missedWin'
  if (loss < limit.excellent) return 'excellent'
  if (loss < limit.good) return 'good'
  if (loss < limit.inaccuracy) return 'inaccuracy'
  return loss < limit.mistake ? 'mistake' : 'blunder'
}

/**
 * Judges one move from the evaluations of the positions before and after it. Everything is compared
 * from the point of view of the player who moved, although scores are stored from White's.
 */
export function reviewMove(
  parent: GameNode,
  node: GameNode,
  before: Evaluated,
  after: Evaluated | null,
  result: GameResult | null,
  inBook = false,
): MoveReview | null {
  const { fen } = parent
  const played = node.move
  const top = before.lines[0]
  const next = after?.lines[0]
  if (!played || !top || (!next && !result)) return null

  const color = turnOf(fen)
  const legal = legalMoves(fen)
  const move = legal.find((candidate) => candidate.san === played.san)
  const bestMove = playLine(fen, top.pv, 1)[0]?.move
  if (!move || !bestMove) return null

  const chancesBefore = chancesFor(color, winningChances(top.score))
  const measured = chancesFor(color, result ? RESULT_CHANCES[result] : winningChances(next!.score))
  const mated = result !== null && measured === 1
  const isBest = mated || played.uci === bestMove.uci
  const loss = isBest ? 0 : Math.max(0, chancesBefore - measured)

  const runnerUp = before.lines[1]
  const runnerUpMove = runnerUp && playLine(fen, runnerUp.pv, 1)[0]?.move
  const second =
    runnerUp && runnerUpMove
      ? { san: runnerUpMove.san, chances: chancesFor(color, winningChances(runnerUp.score)) }
      : null

  const strong = isBest || loss < RULES.loss.excellent
  const sacrifice = strong && !result ? findSacrifice(fen, move, RULES.sacrifice.points) : null
  const recaptures = move.captured !== undefined && parent.move?.to === move.to
  const freePiece = move.captured !== undefined && exchangeGain(fen, inputOf(played.uci)) >= RULES.freePoints

  const sound = sacrifice !== null && measured >= RULES.sacrifice.keeps
  const onlyMove = isBest && second !== null && chancesBefore - second.chances >= RULES.onlyMoveGap

  let category: Category
  if (legal.length === 1) category = 'forced'
  else if (mated) category = 'best'
  else if (inBook && loss < RULES.bookLoss) category = 'book'
  else if (sound && second && second.chances < RULES.sacrifice.easyWin) category = 'brilliant'
  else if (onlyMove && !recaptures && !freePiece) category = 'great'
  else if (isBest) category = 'best'
  else category = categoryOfLoss(loss, chancesBefore, measured)

  const replyStep = next && playLine(node.fen, next.pv, 1)[0]
  const replyMove = replyStep && legalMoves(node.fen).find(({ san }) => san === replyStep.move.san)
  return {
    id: node.id,
    label: numberMoves(fen, [played.san])[0]!,
    san: played.san,
    color,
    category,
    before: chancesBefore,
    after: isBest ? chancesBefore : measured,
    loss,
    scoreBefore: top.score,
    scoreAfter: result ? null : next!.score,
    result,
    isBest,
    best: { san: bestMove.san, uci: bestMove.uci, score: top.score },
    second,
    sacrifice,
    reply: replyMove
      ? {
          san: replyMove.san,
          captures: replyMove.captured ?? null,
          square: replyMove.to,
          gain: replyMove.captured ? exchangeGain(node.fen, replyMove) : 0,
          mate: replyMove.san.endsWith('#'),
        }
      : null,
    bestGain: bestMove.san.includes('x') ? exchangeGain(fen, inputOf(bestMove.uci)) : 0,
  }
}

/** Accuracy of a single move, from 0 to 100. Losing 5% scores 80, 10% scores 63 and 30% scores 26. */
export function moveAccuracy(loss: number): number {
  return 100 * Math.exp(-loss / RULES.accuracyScale)
}

export interface SideSummary {
  /** Average accuracy of all moves that were a choice, or null when there were none. */
  accuracy: number | null
  counts: Readonly<Record<Category, number>>
}

export function summarize(moves: readonly MoveReview[], color: Color): SideSummary {
  const own = moves.filter((move) => move.color === color)
  const chosen = own.filter((move) => move.category !== 'forced')
  const counts = Object.fromEntries(
    CATEGORIES.map((category) => [category, own.filter((move) => move.category === category).length]),
  ) as Record<Category, number>
  return {
    accuracy: chosen.length > 0 ? chosen.reduce((sum, { loss }) => sum + moveAccuracy(loss), 0) / chosen.length : null,
    counts,
  }
}

/** Moves that decided the game: every loss of 10% or more, and every move that had to be found. */
export function keyMoments(moves: readonly MoveReview[]): MoveReview[] {
  return moves.filter(
    ({ category, loss }) => loss >= RULES.loss.inaccuracy || category === 'brilliant' || category === 'great',
  )
}
