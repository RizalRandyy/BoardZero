import { useEffect, useRef, useState } from 'react'
import { track } from '../../analytics/analytics.ts'
import { gameBucket } from '../../analytics/events.ts'
import { splitPgn } from '../../chess/pgn.ts'
import { importGames, type ImportResult } from '../../stores/library.ts'
import { Button } from '../common/Button.tsx'
import { Dialog } from '../common/Dialog.tsx'
import { PgnSource } from '../dialogs/PgnSource.tsx'

const SHOWN_FAILURES = 5
const games = (count: number) => `${count.toLocaleString('en')} ${count === 1 ? 'game' : 'games'}`

/** Saves every game of a PGN file. */
export function ImportGamesDialog({ onClose }: { onClose: () => void }) {
  const [error, setError] = useState('')
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [result, setResult] = useState<(ImportResult & { total: number }) | null>(null)
  const controller = useRef<AbortController>(null)

  // Closing the dialog ends the import. Games saved up to then stay.
  useEffect(() => () => controller.current?.abort(), [])

  const start = async (text: string) => {
    const found = splitPgn(text)
    const failed = () => track('pgn_import_failed', { import_status: 'failed', destination: 'library' })
    if (found.length === 0) {
      failed()
      setError('No chess game was found in this text.')
      return
    }
    setError('')
    setProgress({ done: 0, total: found.length })
    controller.current = new AbortController()
    try {
      const outcome = await importGames(found, (done) => setProgress({ done, total: found.length }), controller.current.signal)
      if (outcome.saved > 0) {
        track('pgn_imported', {
          import_status: outcome.saved === found.length ? 'complete' : 'partial',
          destination: 'library',
          game_count_bucket: gameBucket(outcome.saved),
        })
      } else if (outcome.failed.length > 0) failed()
      if (found.length === 1 && outcome.failed[0]) setError(outcome.failed[0].reason)
      else setResult({ ...outcome, total: found.length })
    } catch (cause) {
      failed()
      setError(cause instanceof Error ? cause.message : 'The games could not be saved.')
    }
    setProgress(null)
  }

  if (result) {
    const skipped = result.total - result.saved - result.failed.length
    return (
      <Dialog title="Import finished" onClose={onClose}>
        <p>{`${games(result.saved)} saved.`}</p>
        {skipped > 0 && <p className="mt-1 text-muted">{`Stopped before the last ${games(skipped)}.`}</p>}
        {result.failed.length > 0 && (
          <div className="mt-3">
            <p className="font-semibold text-danger">{`${games(result.failed.length)} left out:`}</p>
            <ul className="mt-1 space-y-1 text-muted">
              {result.failed.slice(0, SHOWN_FAILURES).map(({ index, reason }) => (
                <li key={index}>{`Game ${index + 1}: ${reason}`}</li>
              ))}
              {result.failed.length > SHOWN_FAILURES && <li>{`And ${result.failed.length - SHOWN_FAILURES} more.`}</li>}
            </ul>
          </div>
        )}
        <div className="mt-4 flex justify-end">
          <Button variant="primary" onClick={onClose}>
            Done
          </Button>
        </div>
      </Dialog>
    )
  }

  return (
    <Dialog title="Import games" onClose={onClose}>
      {progress ? (
        <>
          <p className="mb-2 flex justify-between font-medium">
            Saving games…
            <span className="text-muted tabular-nums">{`${progress.done.toLocaleString('en')} of ${progress.total.toLocaleString('en')}`}</span>
          </p>
          <progress aria-label="Saved games" value={progress.done} max={progress.total} className="h-2 w-full accent-accent" />
          <div className="mt-4 flex justify-end">
            <Button onClick={() => controller.current?.abort()}>Stop</Button>
          </div>
        </>
      ) : (
        <PgnSource submitLabel="Import all" error={error} onError={setError} onText={(text) => void start(text)}>
          <p className="text-muted">Every game is saved as its own entry in this browser.</p>
        </PgnSource>
      )}
    </Dialog>
  )
}
