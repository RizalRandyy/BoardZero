import { ArrowRight, BookOpen, Check, Star, ThumbsUp, X } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Category } from '../../review/categories.ts'

const icon = (Icon: typeof Star) => <Icon strokeWidth={3} className="size-[62%]" />
const text = (symbol: string) => (
  <svg viewBox="0 0 20 20" className="size-full">
    <text x="10" y="14.6" textAnchor="middle" fontSize="13" fontWeight="800" fill="currentColor">
      {symbol}
    </text>
  </svg>
)

// White symbols reach a contrast of at least 4.5 on every color.
const LOOK: Readonly<Record<Category, { color: string; symbol: ReactNode }>> = {
  brilliant: { color: '#0b7580', symbol: text('!!') },
  great: { color: '#2a62b8', symbol: text('!') },
  best: { color: '#1f7a4d', symbol: icon(Star) },
  excellent: { color: '#4a752c', symbol: icon(ThumbsUp) },
  good: { color: '#5b6b62', symbol: icon(Check) },
  book: { color: '#7a5a3c', symbol: icon(BookOpen) },
  inaccuracy: { color: '#8a6500', symbol: text('?!') },
  mistake: { color: '#b0520a', symbol: text('?') },
  missedWin: { color: '#8e3a8e', symbol: icon(X) },
  blunder: { color: '#b3261e', symbol: text('??') },
  forced: { color: '#5d655f', symbol: icon(ArrowRight) },
}

/** Decorative: always place the category's name next to it or in the accessible name around it. */
export function CategoryIcon({ category, className = 'size-5' }: { category: Category; className?: string }) {
  const { color, symbol } = LOOK[category]
  return (
    <span
      aria-hidden
      data-category={category}
      className={`inline-grid shrink-0 place-items-center rounded-full text-white ${className}`}
      style={{ backgroundColor: color }}
    >
      {symbol}
    </span>
  )
}
