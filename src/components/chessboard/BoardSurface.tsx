import { usePreferences } from '../../stores/preferences.ts'

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1']

/** Squares and coordinates, drawn underneath the pieces. */
export function BoardSurface() {
  const orientation = usePreferences((state) => state.orientation)
  const coordinates = usePreferences((state) => state.coordinates)
  const files = orientation === 'white' ? FILES : FILES.toReversed()
  const ranks = orientation === 'white' ? RANKS : RANKS.toReversed()

  return (
    <div
      aria-hidden
      data-testid="board-surface"
      className="board-exact grid grid-cols-8 grid-rows-8 overflow-hidden rounded-sm text-[clamp(0.625rem,1.6cqw,0.875rem)] font-bold ring-1 ring-black/20 select-none"
    >
      {ranks.map((rank, row) =>
        files.map((file, column) => {
          const light = (row + column) % 2 === 0
          return (
            <div
              key={file + rank}
              className={`relative ${light ? 'bg-(--board-light) text-(--board-dark)' : 'bg-(--board-dark) text-(--board-light)'}`}
            >
              {coordinates && column === 0 && <span className="absolute top-[4%] left-[6%] leading-none">{rank}</span>}
              {coordinates && row === 7 && <span className="absolute right-[6%] bottom-[4%] leading-none">{file}</span>}
            </div>
          )
        }),
      )}
    </div>
  )
}
