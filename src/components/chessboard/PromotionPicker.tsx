import type { PieceSymbol } from 'chess.js'
import { createElement, useEffect, useRef } from 'react'
import { PROMOTION_PIECES } from '../../chess/position.ts'

const NAMES = { q: 'queen', n: 'knight', r: 'rook', b: 'bishop' } as const

interface PromotionPickerProps {
  square: string
  color: 'white' | 'black'
  orientation: 'white' | 'black'
  onChoose: (piece: PieceSymbol) => void
  onCancel: () => void
}

/** Lists the pieces down the promotion file, starting from the promotion square. */
export function PromotionPicker({ square, color, orientation, onChoose, onCancel }: PromotionPickerProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const file = square.charCodeAt(0) - 'a'.charCodeAt(0)
  const column = orientation === 'white' ? file : 7 - file
  const atTop = color === orientation

  useEffect(() => {
    dialog.current?.querySelector('button')?.focus()
  }, [])

  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [onCancel])

  return (
    <dialog
      ref={dialog}
      open
      aria-label="Choose a promotion piece"
      className="board-exact absolute top-0 left-0 z-10 m-0 max-h-none max-w-none p-0 bg-transparent"
    >
      <div
        className={`absolute z-10 flex h-1/2 w-1/8 ${atTop ? 'top-0 flex-col' : 'bottom-0 flex-col-reverse'}`}
        style={{ left: `${column * 12.5}%` }}
      >
        {PROMOTION_PIECES.map((piece) => (
          <button
            key={piece}
            type="button"
            aria-label={`Promote to ${NAMES[piece]}`}
            onClick={() => onChoose(piece)}
            className="relative flex-1 bg-[#dfe4dc] -outline-offset-2 hover:bg-[#a9cfb8] focus-visible:bg-[#a9cfb8]"
          >
            {/* Chessground styles pieces only inside its own wrapper class. */}
            <span className="cg-wrap size-full">
              {createElement('piece', { class: `${NAMES[piece]} ${color}`, style: { width: '100%', height: '100%' } })}
            </span>
          </button>
        ))}
      </div>
      <button
        type="button"
        aria-label="Cancel promotion"
        onClick={onCancel}
        className="absolute inset-0 bg-black/45"
      />
    </dialog>
  )
}
