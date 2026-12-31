import { Chess, validateFen, type Color, type Move, type PieceSymbol, type Square } from 'chess.js'

export const PROMOTION_PIECES = ['q', 'n', 'r', 'b'] as const satisfies readonly PieceSymbol[]

export interface MoveInput {
  from: string
  to: string
  promotion?: string
}

export type FenResult = { ok: true; fen: string } | { ok: false; error: string }

const fail = (error: string): FenResult => ({ ok: false, error })

/** chess.js trusts the castling field, so rights without a king and rook at home are removed here. */
function possibleCastling(chess: Chess, rights: string): string {
  const has = (square: Square, type: PieceSymbol, color: Color) => {
    const piece = chess.get(square)
    return piece?.type === type && piece.color === color
  }
  const kept = [...rights].filter((right) => {
    const color = right === right.toUpperCase() ? 'w' : 'b'
    const rank = color === 'w' ? '1' : '8'
    const rookFile = right.toLowerCase() === 'k' ? 'h' : 'a'
    return has(`e${rank}`, 'k', color) && has(`${rookFile}${rank}`, 'r', color)
  })
  return kept.join('') || '-'
}

/** Validates a FEN and returns it normalized. The two move counters may be omitted. */
export function parseFen(input: string): FenResult {
  const fields = input.trim().split(/\s+/)
  if (fields[0] === '') return fail('Enter a FEN first.')
  if (fields.length === 4) fields.push('0', '1')
  if (fields.length !== 6) return fail('A FEN has 6 parts separated by spaces. This one has ' + fields.length + '.')

  const fen = fields.join(' ')
  const syntax = validateFen(fen)
  if (!syntax.ok) return fail((syntax.error ?? 'Invalid FEN').replace(/^Invalid FEN: /, 'This FEN is not valid: ') + '.')

  // Beyond syntax: positions no legal game can reach, which also trip up chess engines.
  for (const [side, pieces] of [['White', /[A-Z]/g], ['Black', /[a-z]/g]] as const) {
    const own = fields[0]!.match(pieces) ?? []
    if (own.length > 16) return fail(`${side} has more than 16 pieces.`)
    if (own.filter((piece) => piece.toLowerCase() === 'p').length > 8) return fail(`${side} has more than 8 pawns.`)
  }

  try {
    const chess = new Chess(fen)
    const waiting: Color = chess.turn() === 'w' ? 'b' : 'w'
    const king = chess.findPiece({ type: 'k', color: waiting })[0]
    if (king && chess.isAttacked(king, chess.turn())) {
      const [mover, other] = waiting === 'b' ? ['White', 'Black'] : ['Black', 'White']
      return fail(`${other} is in check, but it is ${mover}’s turn.`)
    }
    const normalized = chess.fen().split(' ')
    normalized[2] = possibleCastling(chess, normalized[2]!)
    return { ok: true, fen: normalized.join(' ') }
  } catch {
    return fail('This position could not be loaded.')
  }
}

export function turnOf(fen: string): Color {
  return fen.split(' ')[1] === 'b' ? 'b' : 'w'
}

/** Full-move number of the side to move. */
export function moveNumberOf(fen: string): number {
  return Number(fen.split(' ')[5] ?? 1)
}

export function legalMoves(fen: string): Move[] {
  return new Chess(fen).moves({ verbose: true })
}

export function destinations(moves: readonly Move[]): Map<Square, Square[]> {
  const result = new Map<Square, Square[]>()
  for (const { from, to } of moves) {
    const targets = result.get(from)
    if (!targets) result.set(from, [to])
    else if (!targets.includes(to)) targets.push(to)
  }
  return result
}

/** Plays a move with chess.js, or returns null when it is not legal. */
export function tryMove(fen: string, move: MoveInput | string): Move | null {
  try {
    return new Chess(fen).move(move)
  } catch {
    return null
  }
}

export interface PositionStatus {
  text: string
  check: boolean
  /** The king squares when the position is checkmate. */
  checkmate: { winner: Color; winnerSquare: Square; loserSquare: Square } | null
  /** Set when the position itself ends the game. */
  result: '1-0' | '0-1' | '1/2-1/2' | null
}

/** Describes the last position of `line`, a sequence of FENs from the start of the game. */
export function positionStatus(line: readonly string[]): PositionStatus {
  const fen = line.at(-1)
  if (fen === undefined) throw new Error('positionStatus needs at least one position')
  const chess = new Chess(fen)
  const white = chess.turn() === 'w'
  const check = chess.isCheck()

  if (chess.isCheckmate()) {
    const loser = chess.turn()
    const winner = loser === 'w' ? 'b' : 'w'
    return {
      text: `Checkmate, ${white ? 'Black' : 'White'} wins`,
      check,
      checkmate: {
        winner,
        winnerSquare: chess.findPiece({ type: 'k', color: winner })[0]!,
        loserSquare: chess.findPiece({ type: 'k', color: loser })[0]!,
      },
      result: white ? '0-1' : '1-0',
    }
  }
  if (chess.isStalemate()) return { text: 'Draw by stalemate', check, checkmate: null, result: '1/2-1/2' }
  if (chess.isInsufficientMaterial()) return { text: 'Draw, insufficient material', check, checkmate: null, result: '1/2-1/2' }

  // These two are claimable draws: play may continue, so they do not set a result.
  const key = (position: string) => position.split(' ').slice(0, 4).join(' ')
  const current = key(fen)
  if (line.filter((position) => key(position) === current).length >= 3) {
    return { text: 'Draw claimable, threefold repetition', check, checkmate: null, result: null }
  }
  if (chess.isDrawByFiftyMoves()) return { text: 'Draw claimable, fifty-move rule', check, checkmate: null, result: null }

  return { text: `${white ? 'White' : 'Black'} to move${check ? ', in check' : ''}`, check, checkmate: null, result: null }
}
