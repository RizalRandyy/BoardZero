import '@lichess-org/chessground/assets/chessground.base.css'
import '../../styles/pieces.css'
import { Chessground } from '@lichess-org/chessground'
import type { Api } from '@lichess-org/chessground/api'
import type { Key } from '@lichess-org/chessground/types'
import type { PieceSymbol } from 'chess.js'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { movePlayed } from '../../analytics/usage.ts'
import { destinations, legalMoves, positionStatus, turnOf } from '../../chess/position.ts'
import { useCurrentPosition } from '../../hooks/useCurrentPosition.ts'
import { useMediaQuery } from '../../hooks/useMediaQuery.ts'
import { bestAnalysis, useEngine } from '../../stores/engine.ts'
import { boardFen, boardMove, useGame } from '../../stores/game.ts'
import { usePreferences } from '../../stores/preferences.ts'
import { BoardSurface } from './BoardSurface.tsx'
import { CheckmateMarks } from './CheckmateMarks.tsx'
import { PromotionPicker } from './PromotionPicker.tsx'
import { SquareBadge } from './SquareBadge.tsx'

/** `moveMark` goes on the square the last move went to. */
export function Chessboard({ moveMark }: { moveMark?: ReactNode }) {
  const fen = useGame(boardFen)
  const move = useGame(boardMove)
  const previewing = useGame((state) => state.preview !== null)
  const orientation = usePreferences((state) => state.orientation)
  const showDests = usePreferences((state) => state.legalMoves)
  const showLastMove = usePreferences((state) => state.lastMove)
  const animations = usePreferences((state) => state.animations)
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')

  const frame = useRef<HTMLDivElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const api = useRef<Api>(null)
  const [promotion, setPromotion] = useState<{ from: Key; to: Key; fen: string } | null>(null)

  const color = turnOf(fen) === 'w' ? 'white' : 'black'
  const moves = useMemo(() => (previewing ? [] : legalMoves(fen)), [previewing, fen])
  const { check, checkmate } = useMemo(() => positionStatus([fen]), [fen])

  /** Makes the board show the current position, which also takes back a move that was not completed. */
  const sync = useCallback(function sync() {
    api.current?.cancelMove()
    api.current?.set({
      fen,
      orientation,
      turnColor: color,
      check,
      lastMove: move ? [move.from as Key, move.to as Key] : undefined,
      highlight: {
        lastMove: showLastMove,
        custom: new Map(checkmate ? [[checkmate.loserSquare, 'checkmate']] : []),
      },
      animation: { enabled: animations && !reducedMotion, duration: 180 },
      movable: {
        color: previewing ? undefined : color,
        dests: destinations(moves),
        showDests,
        events: {
          after: (from, to) => {
            if (moves.some((legal) => legal.from === from && legal.to === to && legal.promotion)) {
              setPromotion({ from, to, fen })
            } else if (useGame.getState().play({ from, to })) {
              movePlayed()
            } else {
              sync()
            }
          },
        },
      },
    })
  }, [fen, move, color, moves, previewing, check, checkmate, orientation, showDests, showLastMove, animations, reducedMotion])

  useEffect(() => {
    if (!host.current || !frame.current) return
    const board = Chessground(host.current, {
      coordinates: false,
      movable: { free: false },
      premovable: { enabled: false },
      // Publishes the exact board size, which .board-exact uses.
      addDimensionsCssVarsTo: frame.current,
    })
    api.current = board
    return () => {
      board.destroy()
      api.current = null
    }
  }, [])

  useEffect(sync, [sync])

  const showArrow = usePreferences((state) => state.bestMoveArrow) && !previewing
  const { key } = useCurrentPosition().target
  const bestMove = useEngine((state) => bestAnalysis(state, key)?.lines[0]?.pv[0])
  useEffect(() => {
    const arrow = showArrow && bestMove
    api.current?.setAutoShapes(
      arrow ? [{ orig: arrow.slice(0, 2) as Key, dest: arrow.slice(2, 4) as Key, brush: 'green' }] : [],
    )
  }, [showArrow, bestMove])

  // Navigating away while the picker is open abandons that promotion.
  const pending = promotion?.fen === fen ? promotion : null

  const choosePromotion = (piece: PieceSymbol) => {
    if (!pending) return
    setPromotion(null)
    if (useGame.getState().play({ from: pending.from, to: pending.to, promotion: piece })) movePlayed()
  }

  return (
    <div
      ref={frame}
      role="group"
      aria-label={`Chessboard, ${color === 'white' ? 'White' : 'Black'} to move, seen from ${orientation === 'white' ? 'White' : 'Black'}’s side${previewing ? ', previewing an engine line' : ''}`}
      data-fen={fen}
      className={`relative size-full rounded-sm ${previewing ? 'outline-3 outline-accent' : ''}`}
    >
      <BoardSurface />
      <div ref={host} className="absolute! inset-0" />
      {moveMark && move && (
        <div aria-hidden data-testid="move-mark" className="board-exact pointer-events-none absolute top-0 left-0 z-10">
          <SquareBadge square={move.to} orientation={orientation}>
            {moveMark}
          </SquareBadge>
        </div>
      )}
      {checkmate && (
        <CheckmateMarks
          winnerSquare={checkmate.winnerSquare}
          loserSquare={checkmate.loserSquare}
          orientation={orientation}
        />
      )}
      {pending && (
        <PromotionPicker
          square={pending.to}
          color={color}
          orientation={orientation}
          onChoose={choosePromotion}
          onCancel={() => {
            setPromotion(null)
            sync()
          }}
        />
      )}
    </div>
  )
}
