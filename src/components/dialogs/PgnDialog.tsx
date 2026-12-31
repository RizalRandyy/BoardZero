import { useEffect, useId, useState } from 'react'
import { track } from '../../analytics/analytics.ts'
import { gameBucket } from '../../analytics/events.ts'
import { analysisStarted } from '../../analytics/usage.ts'
import { parseHeaders, parsePgn, splitPgn } from '../../chess/pgn.ts'
import { useGame } from '../../stores/game.ts'
import { Button } from '../common/Button.tsx'
import { Dialog } from '../common/Dialog.tsx'
import { PgnSource } from './PgnSource.tsx'

const VISIBLE_GAMES = 100
const CHUNK = 1000

function describeGame(pgn: string, index: number) {
  const { White = '?', Black = '?', Event, Date, Result } = parseHeaders(pgn)
  const details = [Event, Date?.replace(/\.\?\?/g, ''), Result].filter((part) => part && !/^[?*]+$/.test(part))
  return { index, players: `${White} – ${Black}`, details: details.join(', ') }
}

type GameSummary = ReturnType<typeof describeGame>

/** Reads headers in small batches, so the page stays responsive with very large files. */
function useGameSummaries(games: string[] | null): GameSummary[] {
  const [summaries, setSummaries] = useState<GameSummary[]>([])
  useEffect(() => {
    if (!games) return
    const result: GameSummary[] = []
    let timer = 0
    const step = () => {
      for (const pgn of games.slice(result.length, result.length + CHUNK)) result.push(describeGame(pgn, result.length))
      // Show the first batch at once, then only the finished list.
      if (result.length <= CHUNK || result.length === games.length) setSummaries([...result])
      if (result.length < games.length) timer = window.setTimeout(step)
    }
    timer = window.setTimeout(step)
    return () => {
      clearTimeout(timer)
      setSummaries([])
    }
  }, [games])
  return summaries
}

interface PgnDialogProps {
  onClose: () => void
  /** Called with anything that had to be left out of the imported game. */
  onImported: (warnings: string[]) => void
}

export function PgnDialog({ onClose, onImported }: PgnDialogProps) {
  const [games, setGames] = useState<string[] | null>(null)
  const [filter, setFilter] = useState('')
  const [error, setError] = useState('')
  const id = useId()

  const summaries = useGameSummaries(games)
  const loading = games !== null && summaries.length < games.length
  const query = filter.trim().toLowerCase()
  const matches = query
    ? summaries.filter((game) => `${game.players} ${game.details}`.toLowerCase().includes(query))
    : summaries

  const importGame = (pgn: string) => {
    try {
      const { game, warnings } = parsePgn(pgn)
      useGame.getState().open(game)
      track('pgn_imported', {
        import_status: warnings.length > 0 ? 'partial' : 'complete',
        destination: 'board',
        game_count_bucket: gameBucket(1),
      })
      analysisStarted('pgn')
      onImported(warnings)
      onClose()
    } catch (cause) {
      track('pgn_import_failed', { import_status: 'failed', destination: 'board' })
      setError(cause instanceof Error ? cause.message : 'This game could not be read.')
    }
  }

  const read = (source: string) => {
    setError('')
    const found = splitPgn(source)
    if (found.length > 1) setGames(found)
    else importGame(found[0] ?? '')
  }

  if (games) {
    return (
      <Dialog title="Choose a game" onClose={onClose}>
        <label htmlFor={id} className="mb-1.5 block font-medium">
          Search {games.length.toLocaleString('en')} games
        </label>
        <input
          id={id}
          type="search"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          placeholder="Player, event or year"
          className="h-10 w-full rounded-md border border-control bg-canvas px-3 text-base md:text-sm"
        />
        <p role="alert" className="min-h-5 text-danger">
          {error}
        </p>
        <ul className="max-h-80 divide-y divide-line overflow-y-auto rounded-md border border-line">
          {matches.slice(0, VISIBLE_GAMES).map((game) => (
            <li key={game.index}>
              <button
                type="button"
                onClick={() => importGame(games[game.index]!)}
                className="w-full px-3 py-2 text-left -outline-offset-2 hover:bg-raised"
              >
                <span className="block font-medium">{game.players}</span>
                <span className="block text-muted">{game.details || `Game ${game.index + 1}`}</span>
              </button>
            </li>
          ))}
          {matches.length === 0 && (
            <li className="px-3 py-4 text-muted">{loading ? 'Reading games…' : 'No games match this search.'}</li>
          )}
        </ul>
        <div className="mt-3 flex items-center justify-between gap-3">
          <Button
            onClick={() => {
              setGames(null)
              setError('')
              setFilter('')
            }}
          >
            Back
          </Button>
          {matches.length > VISIBLE_GAMES && (
            <p className="text-muted">Showing the first {VISIBLE_GAMES}. Search to narrow the list.</p>
          )}
        </div>
      </Dialog>
    )
  }

  return (
    <Dialog title="Import PGN" onClose={onClose}>
      <PgnSource submitLabel="Import" error={error} onError={setError} onText={read} />
    </Dialog>
  )
}
