import { Chess, type Move, type PieceSymbol } from 'chess.js'
import { turnOf } from './position.ts'

/** Usual point values. A king is never captured, but it recaptures last. */
export const PIECE_VALUE: Readonly<Record<PieceSymbol, number>> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
export const PIECE_NAME: Readonly<Record<PieceSymbol, string>> = {
  p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king',
}

const attackerRank = (move: Move) => (move.piece === 'k' ? 100 : PIECE_VALUE[move.piece])
const winnings = (move: Move) =>
  (move.captured ? PIECE_VALUE[move.captured] : 0) + (move.promotion ? PIECE_VALUE[move.promotion] - PIECE_VALUE.p : 0)

/** Points the side to move wins on `square` with its cheapest attacker, or 0 when capturing does not pay. */
function recapture(chess: Chess, square: string): number {
  const attackers = chess.moves({ verbose: true }).filter((move) => move.captured && move.to === square)
  const cheapest = attackers.sort((a, b) => attackerRank(a) - attackerRank(b))[0]
  return cheapest ? Math.max(0, gainOf(chess, cheapest)) : 0
}

function gainOf(chess: Chess, move: Move): number {
  chess.move(move)
  const gain = winnings(move) - recapture(chess, move.to)
  chess.undo()
  return gain
}

/** Points won by a legal move after all captures on its target square, counting only that square. */
export function exchangeGain(fen: string, move: { from: string; to: string; promotion?: string }): number {
  const chess = new Chess(fen)
  const legal = chess
    .moves({ verbose: true })
    .find(({ from, to, promotion }) => from === move.from && to === move.to && promotion === move.promotion)
  return legal ? gainOf(chess, legal) : 0
}

export interface HangingPiece {
  piece: PieceSymbol
  /** Points the side to move wins by capturing it. */
  gain: number
}

/** Pieces the side to move can capture with profit, by square. */
export function hangingPieces(fen: string): Map<string, HangingPiece> {
  const chess = new Chess(fen)
  const result = new Map<string, HangingPiece>()
  for (const move of chess.moves({ verbose: true })) {
    if (!move.captured) continue
    const gain = gainOf(chess, move)
    if (gain > (result.get(move.to)?.gain ?? 0)) result.set(move.to, { piece: move.captured, gain })
  }
  return result
}

/** The same position with the other side to move, or null when that is not possible because of a check. */
function passTurn(fen: string): string | null {
  if (new Chess(fen).isCheck()) return null
  const fields = fen.split(' ')
  fields[1] = turnOf(fen) === 'w' ? 'b' : 'w'
  fields[3] = '-'
  return fields.join(' ')
}

export interface Sacrifice extends HangingPiece {
  square: string
}

/**
 * The piece a move newly offers, if any: the opponent can win at least `points` more than the move
 * captured. Pieces that were already hanging do not count, because leaving them is not an offer. In check
 * that cannot be told, and the player has other worries, so then only the moved piece counts.
 */
export function findSacrifice(before: string, move: Move, points: number): Sacrifice | null {
  const captured = move.captured ? PIECE_VALUE[move.captured] : 0
  const offers = [...hangingPieces(move.after)]
    .map(([square, { piece, gain }]) => ({ square, piece, gain: gain - captured }))
    .filter(({ square, gain }) => gain >= points && !(move.promotion && square === move.to))
    .sort((a, b) => b.gain - a.gain)
  if (offers.length === 0) return null
  const passed = passTurn(before)
  if (!passed) return offers.find(({ square }) => square === move.to) ?? null
  const already = hangingPieces(passed)
  return offers.find(({ square }) => (already.get(square === move.to ? move.from : square)?.gain ?? 0) < points) ?? null
}
