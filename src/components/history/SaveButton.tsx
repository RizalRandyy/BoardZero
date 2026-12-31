import { Check, Save, TriangleAlert } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { track } from '../../analytics/analytics.ts'
import { moveBucket } from '../../analytics/events.ts'
import { endOfLine, pathTo, ROOT_ID } from '../../chess/game.ts'
import { resultOf } from '../../chess/pgn.ts'
import { describeStorageError } from '../../storage/database.ts'
import { defaultName } from '../../storage/records.ts'
import { useGame } from '../../stores/game.ts'
import { loadLibrary, renameRecord, saveCurrent, useLibrary, useLinkedId } from '../../stores/library.ts'
import { Button } from '../common/Button.tsx'
import { Dialog } from '../common/Dialog.tsx'
import { TextField } from '../common/TextField.tsx'

const RESULTS = [
  ['*', 'Not finished'],
  ['1-0', 'White won'],
  ['0-1', 'Black won'],
  ['1/2-1/2', 'Draw'],
] as const
const DETAILS = ['White', 'Black', 'Event', 'Date'] as const

function SaveDialog({ linkedId, onClose }: { linkedId: string | undefined; onClose: () => void }) {
  const game = useGame((state) => state.game)
  const linked = useLibrary((state) => state.records?.find(({ id }) => id === linkedId))
  const saveError = useLibrary((state) => state.saveError)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const headerOf = (name: string) => (/^[?.*]*$/.test(game.headers[name] ?? '') ? '' : game.headers[name]!)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const field = (name: string) => String(data.get(name) ?? '').trim()
    const copy = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'copy'
    // Unchanged fields are left alone, so placeholders such as "?" in imported games survive.
    const changes = Object.fromEntries(
      [...DETAILS, 'Result'].filter((name) => field(name) !== (name === 'Result' ? resultOf(game) : headerOf(name))).map((name) => [name, field(name)]),
    )
    setBusy(true)
    try {
      useGame.getState().setHeaders(changes)
      const suggestion = defaultName(game)
      const name = field('name') === suggestion ? '' : field('name')
      if (linkedId && !copy) await renameRecord(linkedId, field('name'))
      else {
        await saveCurrent(name)
        track('analysis_saved', { move_count_bucket: moveBucket(pathTo(game, endOfLine(game, ROOT_ID)).length - 1) })
      }
      onClose()
    } catch (cause) {
      setError(cause instanceof Error && cause.cause ? cause.message : describeStorageError(cause))
      setBusy(false)
    }
  }

  return (
    <Dialog title={linkedId ? 'Saved analysis' : 'Save analysis'} onClose={onClose}>
      <form onSubmit={(event) => void submit(event)}>
        <TextField label="Name" name="name" defaultValue={linked?.name ?? defaultName(game)} maxLength={200} autoComplete="off" />
        <details className="mt-4 rounded-md border border-line">
          <summary className="px-3 py-2 font-medium">Game details</summary>
          <div className="grid gap-3 px-3 pb-3 sm:grid-cols-2">
            {DETAILS.map((name) => (
              <TextField
                key={name}
                label={name}
                name={name}
                defaultValue={headerOf(name)}
                maxLength={200}
                autoComplete="off"
                placeholder={name === 'Date' ? '2026.12.31' : ''}
              />
            ))}
            <label className="font-medium">
              Result
              <select
                name="Result"
                defaultValue={resultOf(game)}
                className="mt-1 block h-10 w-full rounded-md border border-control bg-canvas px-2 text-base font-normal md:text-sm"
              >
                {RESULTS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </details>
        <p className="mt-3 text-muted">
          {linkedId ? 'Changes you make to this game are saved automatically. ' : 'After this, changes are saved automatically. '}
          It is kept only in this browser on this device, and clearing the browser’s site data deletes it.
        </p>
        <p role="alert" className="min-h-5 text-danger">
          {error || saveError}
        </p>
        <div className="mt-2 flex flex-wrap justify-end gap-2">
          {linkedId && (
            <Button type="submit" value="copy" disabled={busy} className="mr-auto">
              Save as a copy
            </Button>
          )}
          <Button type="submit" variant="primary" disabled={busy}>
            {linkedId ? 'Done' : 'Save'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

/** Saves the game on the board, and shows whether it is saved. */
export function SaveButton() {
  const [open, setOpen] = useState(false)
  const linkedId = useLinkedId()
  const failed = useLibrary((state) => state.saveError !== '') && linkedId !== undefined
  const loaded = useLibrary((state) => state.records !== null)

  useEffect(() => {
    if (open && !loaded) void loadLibrary()
  }, [open, loaded])

  return (
    <>
      <Button
        icon={failed ? TriangleAlert : linkedId ? Check : Save}
        className={`max-md:px-2.5 ${failed ? 'text-danger' : ''}`}
        onClick={() => setOpen(true)}
      >
        <span className="max-md:sr-only">{failed ? 'Not saved' : linkedId ? 'Saved' : 'Save'}</span>
      </Button>
      {/* Waits for the list when this game is saved already, because its name is in there. */}
      {open && (!linkedId || loaded) && <SaveDialog linkedId={linkedId} onClose={() => setOpen(false)} />}
    </>
  )
}
