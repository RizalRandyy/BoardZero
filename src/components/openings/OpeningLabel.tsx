import { Link } from '../../app/router.tsx'
import { openingOf } from '../../chess/openings.ts'
import { useCurrentLine } from '../../hooks/useCurrentLine.ts'
import { exploreCurrent } from '../../stores/explorer.ts'

/** Names the opening of the current line and leads to it in the explorer. */
export default function OpeningLabel() {
  const opening = openingOf(useCurrentLine().map((node) => node.fen))
  if (!opening) return null
  return (
    <p className="flex shrink-0 items-baseline gap-2 px-4 pb-2 tablet-portrait:hidden">
      <span className="font-semibold text-muted tabular-nums">{opening.eco}</span>
      <Link
        href="/openings"
        title={`${opening.name}. Show in the Opening Explorer`}
        onClickCapture={exploreCurrent}
        className="truncate underline decoration-control underline-offset-4 hover:decoration-accent"
      >
        {opening.name}
      </Link>
    </p>
  )
}
