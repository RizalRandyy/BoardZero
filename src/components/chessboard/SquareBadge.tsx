import type { ReactNode } from 'react'

interface SquareBadgeProps {
  square: string
  orientation: 'white' | 'black'
  children: ReactNode
}

/** Places a small mark in the top right corner of a square. Needs a parent the size of the board. */
export function SquareBadge({ square, orientation, children }: SquareBadgeProps) {
  const file = square.charCodeAt(0) - 'a'.charCodeAt(0)
  const rank = Number(square[1]) - 1
  const column = orientation === 'white' ? file : 7 - file
  const row = orientation === 'white' ? 7 - rank : rank
  return (
    <div className="absolute size-1/8" style={{ left: `${column * 12.5}%`, top: `${row * 12.5}%` }}>
      <div className="absolute top-[2%] right-[2%] grid size-[34%]">{children}</div>
    </div>
  )
}
