import { Download, FileUp, Pencil, Trash2 } from 'lucide-react'
import { useDeferredValue, useEffect, useMemo, useState, type FormEvent } from 'react'
import { track } from '../../analytics/analytics.ts'
import { gameBucket } from '../../analytics/events.ts'
import { Link, navigate } from '../../app/router.tsx'
import { Button, IconButton } from '../../components/common/Button.tsx'
import { Dialog } from '../../components/common/Dialog.tsx'
import { TextField } from '../../components/common/TextField.tsx'
import { ImportGamesDialog } from '../../components/history/ImportGamesDialog.tsx'
import { MiniBoard } from '../../components/history/MiniBoard.tsx'
import { describeStorageError } from '../../storage/database.ts'
import { selectRecords, type RecordFilter, type SavedAnalysis, type SortOrder } from '../../storage/records.ts'
import { deleteRecord, flush, loadLibrary, openRecord, renameRecord, LIST_PAGE, setView, useLibrary } from '../../stores/library.ts'
import { downloadText, PGN_TYPE, pgnFileName } from '../../utils/download.ts'

const FILTERS: readonly (readonly [RecordFilter, string])[] = [
  ['all', 'Everything'],
  ['white', 'White won'],
  ['black', 'Black won'],
  ['draw', 'Draws'],
  ['open', 'Unfinished games'],
  ['position', 'Positions'],
]
const time = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' })

function describe({ white, black, name, result, plies, eco, opening, kind, event }: SavedAnalysis): string[] {
  const players = white || black ? `${white || '?'} – ${black || '?'}` : ''
  const moves = Math.ceil(plies / 2)
  return [
    players === name ? '' : players,
    result.replace('1/2-1/2', '½–½'),
    kind === 'position' ? 'Position' : `${moves} ${moves === 1 ? 'move' : 'moves'}`,
    opening && `${eco} ${opening}`,
    event,
  ].filter(Boolean)
}

function RenameDialog({ record, onClose }: { record: SavedAnalysis; onClose: () => void }) {
  const [error, setError] = useState('')
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    try {
      await renameRecord(record.id, String(new FormData(event.currentTarget).get('name')))
      onClose()
    } catch (cause) {
      setError(describeStorageError(cause))
    }
  }
  return (
    <Dialog title="Rename" onClose={onClose}>
      <form onSubmit={(event) => void submit(event)}>
        <TextField label="Name" name="name" defaultValue={record.name} required maxLength={200} autoComplete="off" />
        <p role="alert" className="min-h-5 text-danger">
          {error}
        </p>
        <div className="mt-2 flex justify-end">
          <Button type="submit" variant="primary">
            Rename
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

function DeleteDialog({ id, name, onClose }: { id: string; name: string; onClose: () => void }) {
  const [error, setError] = useState('')
  return (
    <Dialog title="Delete this entry?" onClose={onClose}>
      <p>
        <strong className="font-semibold break-words">{name}</strong> will be deleted from this browser. This can’t be undone.
      </p>
      <p role="alert" className="min-h-5 text-danger">
        {error}
      </p>
      <div className="mt-2 flex justify-end gap-2">
        <Button onClick={onClose}>Keep</Button>
        <Button
          variant="danger"
          onClick={() => {
            deleteRecord(id).then(
              () => {
                track('analysis_deleted', { scope: 'one' })
                onClose()
              },
              (cause: unknown) => setError(describeStorageError(cause)),
            )
          }}
        >
          Delete
        </Button>
      </div>
    </Dialog>
  )
}

export default function MyAnalysesPage() {
  const { records, damaged, loadError, view } = useLibrary()
  const { query, order, filter, limit } = view
  const [dialog, setDialog] = useState<{ type: 'import' } | { type: 'rename'; record: SavedAnalysis } | { type: 'delete'; id: string; name: string } | null>(null)
  const [openError, setOpenError] = useState('')
  const closeDialog = () => setDialog(null)

  useEffect(() => {
    // Changes that are still waiting belong in the list.
    void flush().then(loadLibrary)
  }, [])

  const search = useDeferredValue(query)
  const shown = useMemo(() => selectRecords(records ?? [], search, order, filter), [records, search, order, filter])

  const open = async (record: SavedAnalysis) => {
    setOpenError('')
    try {
      await openRecord(record.id)
      track('analysis_opened_from_history')
      navigate('/')
    } catch (cause) {
      setOpenError(`“${record.name}” could not be opened. ${cause instanceof Error && !(cause instanceof DOMException) ? cause.message : describeStorageError(cause)}`)
      void loadLibrary()
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 md:px-6 md:py-8">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-bold max-sm:w-full">My Analyses</h1>
        {shown.length > 0 && (
          <Button
            icon={Download}
            className="max-sm:flex-1"
            onClick={() => {
              downloadText('boardzero-games.pgn', shown.map(({ pgn }) => pgn.trimEnd()).join('\n\n') + '\n', PGN_TYPE)
              track('pgn_exported', { export_status: 'complete', export_type: 'library', game_count_bucket: gameBucket(shown.length) })
            }}
          >
            {search.trim() || filter !== 'all' ? `Export ${shown.length.toLocaleString('en')} found` : 'Export all'}
          </Button>
        )}
        <Button icon={FileUp} variant="primary" className="max-sm:flex-1" onClick={() => setDialog({ type: 'import' })}>
          Import games
        </Button>
      </div>
      <p className="mt-1 text-muted">
        Kept in this browser on this device only, not synchronized. Clearing the browser’s site data deletes them, so{' '}
        <Link href="/settings" className="text-accent underline underline-offset-4">
          keep a backup
        </Link>
        .
      </p>

      {loadError && (
        <p role="alert" className="mt-5 font-medium text-danger">
          {loadError}
        </p>
      )}
      {openError && (
        <p role="alert" className="mt-5 font-medium text-danger">
          {openError}
        </p>
      )}

      {records && records.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-2">
          <input
            type="search"
            aria-label="Search saved analyses"
            placeholder="Name, player, event or opening"
            value={query}
            onChange={(event) => setView({ query: event.target.value })}
            className="h-10 min-w-0 flex-1 max-sm:basis-full rounded-md border border-control bg-surface px-3 text-base md:text-sm"
          />
          <select
            aria-label="Show"
            value={filter}
            onChange={(event) => setView({ filter: event.target.value as RecordFilter })}
            className="h-10 min-w-0 rounded-md border border-control bg-surface px-2 text-base max-sm:flex-1 md:text-sm"
          >
            {FILTERS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <select
            aria-label="Sort by"
            value={order}
            onChange={(event) => setView({ order: event.target.value as SortOrder })}
            className="h-10 min-w-0 rounded-md border border-control bg-surface px-2 text-base max-sm:flex-1 md:text-sm"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="played">Date played</option>
            <option value="name">Name</option>
          </select>
        </div>
      )}

      {!records && !loadError && (
        <p role="status" className="mt-6 text-muted">
          Loading…
        </p>
      )}
      {records?.length === 0 && (
        <p className="mt-6 max-w-prose text-base">
          Nothing saved yet. Use <strong className="font-semibold">Save</strong> in{' '}
          <Link href="/" className="text-accent underline underline-offset-4">
            Analysis
          </Link>{' '}
          to keep a game or position, or import a PGN file here.
        </p>
      )}
      {records && records.length > 0 && shown.length === 0 && (
        <p role="status" className="mt-6 text-muted">
          Nothing matches.{' '}
          <button type="button" className="text-accent underline underline-offset-4" onClick={() => setView({ query: '', filter: 'all' })}>
            Show everything
          </button>
        </p>
      )}

      {shown.length > 0 && (
        <ul aria-label="Saved analyses" className="mt-4 divide-y divide-line rounded-lg border border-line bg-surface">
          {shown.slice(0, limit).map((record) => (
            <li key={record.id} className="flex items-center gap-1 pr-2">
              <button
                type="button"
                onClick={() => void open(record)}
                className="flex min-w-0 flex-1 items-center gap-3 rounded-md p-3 text-left -outline-offset-2 hover:bg-raised"
              >
                <MiniBoard fen={record.fen} />
                <span className="min-w-0 leading-5">
                  <span className="block truncate font-semibold">{record.name}</span>
                  <span className="line-clamp-2 text-muted">{describe(record).join(', ')}</span>
                  <span className="block text-xs text-muted">{time.format(record.updatedAt)}</span>
                </span>
              </button>
              <div className="flex shrink-0 max-sm:flex-col">
                <IconButton icon={Pencil} label={`Rename ${record.name}`} onClick={() => setDialog({ type: 'rename', record })} />
                <IconButton
                  icon={Download}
                  label={`Download ${record.name}`}
                  onClick={() => {
                    downloadText(pgnFileName({ White: record.name }), record.pgn, PGN_TYPE)
                    track('pgn_exported', { export_status: 'complete', export_type: 'library', game_count_bucket: gameBucket(1) })
                  }}
                />
                <IconButton
                  icon={Trash2}
                  label={`Delete ${record.name}`}
                  onClick={() => setDialog({ type: 'delete', id: record.id, name: record.name })}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      {shown.length > limit && (
        <div className="mt-4 flex items-center justify-center gap-3">
          <Button onClick={() => setView({ limit: limit + LIST_PAGE })}>Show more</Button>
          <span className="text-muted">{`${limit} of ${shown.length.toLocaleString('en')}`}</span>
        </div>
      )}

      {damaged.length > 0 && (
        <section aria-label="Damaged entries" className="mt-6 rounded-lg border border-line p-4">
          <h2 className="font-semibold">
            {damaged.length === 1 ? 'One entry can’t be read' : `${damaged.length} entries can’t be read`}
          </h2>
          <p className="mt-1 text-muted">Their data is damaged. They stay stored until you delete them.</p>
          <ul className="mt-2">
            {damaged.map((id) => (
              <li key={id} className="flex items-center justify-between gap-2">
                <span className="truncate font-mono text-xs">{id}</span>
                <Button variant="ghost" onClick={() => setDialog({ type: 'delete', id, name: `Damaged entry ${id}` })}>
                  Delete
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {dialog?.type === 'import' && <ImportGamesDialog onClose={closeDialog} />}
      {dialog?.type === 'rename' && <RenameDialog record={dialog.record} onClose={closeDialog} />}
      {dialog?.type === 'delete' && <DeleteDialog id={dialog.id} name={dialog.name} onClose={closeDialog} />}
    </div>
  )
}
