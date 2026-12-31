import { Swords } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { track } from '../../analytics/analytics.ts'
import { movePlayed } from '../../analytics/usage.ts'
import { navigate } from '../../app/router.tsx'
import { numberMoves } from '../../chess/notation.ts'
import { bookLength, continuations, openingOf, searchOpenings, type Opening } from '../../chess/openings.ts'
import { DEFAULT_POSITION } from 'chess.js'
import { useCurrentLine } from '../../hooks/useCurrentLine.ts'
import { carryToAnalysis, showLine } from '../../stores/explorer.ts'
import { useGame } from '../../stores/game.ts'
import { Button } from '../common/Button.tsx'

const MAX_RESULTS = 60
const { goTo, play } = useGame.getState()

const numbered = ({ moves }: Opening) => numberMoves(DEFAULT_POSITION, moves.split(' ')).join(' ')

function Results({ query, onChoose }: { query: string; onChoose: () => void }) {
  const results = useMemo(() => searchOpenings(query), [query])
  return (
    <section aria-label="Search results" className="px-2 pb-3">
      <p role="status" className="px-2 pb-1 text-xs text-muted">
        {results.length === 0
          ? 'No opening matches. Try a shorter name, or an ECO code such as B90.'
          : results.length > MAX_RESULTS
            ? `${results.length.toLocaleString('en')} openings, showing the first ${MAX_RESULTS}`
            : `${results.length} ${results.length === 1 ? 'opening' : 'openings'}`}
      </p>
      <ul>
        {results.slice(0, MAX_RESULTS).map((opening) => (
          <li key={opening.moves}>
            <button
              type="button"
              onClick={() => {
                showLine(opening.moves)
                onChoose()
              }}
              className="flex w-full gap-3 rounded-md px-2 py-1.5 text-left hover:bg-raised"
            >
              <span className="w-8 shrink-0 font-semibold text-muted tabular-nums">{opening.eco}</span>
              <span className="min-w-0">
                <span className="block font-medium">{opening.name}</span>
                <span className="block truncate text-xs text-muted">{numbered(opening)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

function CurrentOpening() {
  const line = useCurrentLine()
  const fens = line.map((node) => node.fen)
  const opening = openingOf(fens)
  const known = bookLength(fens)
  const played = line.slice(1)
  const labels = numberMoves(fens[0]!, played.map((node) => node.move!.san))

  let hint = ''
  if (played.length === 0) hint = 'Play a move, pick a continuation or search for an opening.'
  else if (!opening) hint = 'This line has no name in the list.'
  else if (known < played.length) hint = `The line leaves the named openings with ${labels[known]}.`

  return (
    <section aria-label="Current opening" className="border-y border-line px-4 py-3">
      <h2 className="text-base leading-snug font-bold">
        {opening && <span className="mr-2 text-muted tabular-nums">{opening.eco}</span>}
        {opening?.name ?? (played.length === 0 ? 'Starting position' : 'Unnamed line')}
      </h2>
      {played.length > 0 && (
        <p aria-label="Moves" className="mt-1.5 flex flex-wrap">
          {played.map((node, index) => (
            <button
              key={node.id}
              type="button"
              aria-current={index === played.length - 1 ? 'step' : undefined}
              onClick={() => goTo(node.id)}
              className="-ml-1 rounded-sm px-1 py-0.5 hover:bg-raised aria-[current]:font-bold pointer-coarse:py-1.5"
            >
              {labels[index]}
            </button>
          ))}
        </p>
      )}
      {hint && <p className="mt-1 text-muted">{hint}</p>}
      {played.length > 0 && (
        <Button
          icon={Swords}
          className="mt-3"
          onClick={() => {
            carryToAnalysis()
            navigate('/')
          }}
        >
          Continue in Analysis
        </Button>
      )}
    </section>
  )
}

function Continuations() {
  const fen = useCurrentLine().at(-1)!.fen
  const moves = useMemo(() => continuations(fen), [fen])
  return (
    <section aria-label="Continuations" className="px-2 py-3">
      <h2 className="flex items-baseline justify-between px-2 pb-1">
        <span className="font-semibold">Continuations</span>
        {moves.length > 0 && <span className="text-xs text-muted">Named lines</span>}
      </h2>
      {moves.length === 0 ? (
        <p className="px-2 text-muted">No named opening continues from here.</p>
      ) : (
        <ul>
          {moves.map(({ move, lines, opening }) => (
            <li key={move.uci}>
              <button
                type="button"
                onClick={() => {
                  if (play({ from: move.from, to: move.to, promotion: move.uci[4] ?? '' })) movePlayed()
                }}
                className="flex w-full items-baseline gap-3 rounded-md px-2 py-1 text-left hover:bg-raised pointer-coarse:py-2.5"
              >
                <span className="w-12 shrink-0 font-semibold">{move.san}</span>
                <span className="min-w-0 flex-1 truncate text-muted">{opening?.name}</span>
                <span className="shrink-0 tabular-nums">{lines.toLocaleString('en')}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** Counts a search once typing pauses. Going on with the same text is still the same search. */
function useSearchCount(query: string): () => void {
  const counted = useRef('')
  const text = query.trim()
  const count = () => {
    const last = counted.current
    counted.current = text
    if (text && !(last && (text.startsWith(last) || last.startsWith(text)))) {
      track('opening_searched', { has_results: searchOpenings(text).length > 0 })
    }
  }
  const latest = useRef(count)
  useEffect(() => {
    latest.current = count
  })
  useEffect(() => {
    const timer = setTimeout(() => latest.current(), text ? 1200 : 0)
    return () => clearTimeout(timer)
  }, [text])
  return count
}

export function ExplorerPanel() {
  const [query, setQuery] = useState('')
  const countSearch = useSearchCount(query)
  const id = useId()
  return (
    <aside
      id="analysis-panel"
      aria-label="Opening explorer"
      className="min-h-0 overflow-y-auto rounded-lg border border-line bg-surface"
    >
      <div className="px-4 pt-4 pb-3">
        <label htmlFor={id} className="mb-1.5 block font-medium">
          Find an opening
        </label>
        <input
          id={id}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Name or ECO code"
          className="h-10 w-full rounded-md border border-control bg-canvas px-3 text-base md:text-sm"
        />
      </div>
      {query.trim() ? (
        <Results query={query} onChoose={() => {
            countSearch()
            setQuery('')
          }} />
      ) : (
        <>
          <CurrentOpening />
          <Continuations />
        </>
      )}
      <p className="border-t border-line px-4 py-3 text-xs leading-5 text-muted">
        Names and lines come from the public domain list by{' '}
        <a
          href="https://github.com/lichess-org/chess-openings"
          target="_blank"
          rel="noreferrer"
          className="text-accent underline underline-offset-4"
        >
          Lichess
        </a>
        . “Named lines” counts entries of that list. It says nothing about how often a move is played or how well it
        scores.
      </p>
    </aside>
  )
}
