import { Crown, Hash, type LucideIcon } from 'lucide-react'
import { SquareBadge } from './SquareBadge.tsx'

interface CheckmateMarksProps {
  winnerSquare: string
  loserSquare: string
  orientation: 'white' | 'black'
}

function KingMark({ square, icon: Icon, name, className }: {
  square: string
  icon: LucideIcon
  name: string
  className: string
}) {
  return (
    <span
      data-testid={name}
      data-square={square}
      className={`grid place-items-center rounded-full text-white shadow-md ring-1 ring-white/80 ${className}`}
    >
      <Icon strokeWidth={3} className="size-[68%]" />
    </span>
  )
}

/** Marks both kings. Hidden from screen readers: the position status already says it. */
export function CheckmateMarks({ winnerSquare, loserSquare, orientation }: CheckmateMarksProps) {
  return (
    <div aria-hidden className="board-exact pointer-events-none absolute top-0 left-0 z-10">
      <SquareBadge square={loserSquare} orientation={orientation}>
        <KingMark square={loserSquare} icon={Hash} name="mated-king" className="bg-[#b3261e]" />
      </SquareBadge>
      <SquareBadge square={winnerSquare} orientation={orientation}>
        <KingMark square={winnerSquare} icon={Crown} name="winning-king" className="bg-[#1f7a4d]" />
      </SquareBadge>
    </div>
  )
}
