import { createElement } from 'react'

const NAMES: Readonly<Record<string, string>> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }

/** A small still picture of a position. Decorative: the text next to it describes the entry. */
export function MiniBoard({ fen }: { fen: string }) {
  const pieces = (fen.split(' ')[0] ?? '').split('/').flatMap((row, rank) => {
    let file = 0
    return [...row].flatMap((symbol) => {
      if (/\d/.test(symbol)) {
        file += Number(symbol)
        return []
      }
      const name = NAMES[symbol.toLowerCase()]
      const place = { left: `${file * 12.5}%`, top: `${rank * 12.5}%` }
      const square = `${rank}${file}`
      file++
      // Chessground's artwork is attached to these element and class names.
      return name && file <= 8 && rank < 8
        ? [createElement('piece', { key: square, class: `${name} ${symbol === symbol.toLowerCase() ? 'black' : 'white'}`, style: place })]
        : []
    })
  })
  return (
    <span
      aria-hidden
      className="cg-wrap mini-board relative size-16 shrink-0 overflow-hidden rounded-sm bg-[conic-gradient(var(--board-dark)_25%,var(--board-light)_0_50%,var(--board-dark)_0_75%,var(--board-light)_0)] bg-size-[25%_25%]"
    >
      {pieces}
    </span>
  )
}
