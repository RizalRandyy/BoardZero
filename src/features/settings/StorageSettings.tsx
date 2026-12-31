import { Download, FileUp, Trash2, TriangleAlert } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { track } from '../../analytics/analytics.ts'
import { gameBucket } from '../../analytics/events.ts'
import { Button } from '../../components/common/Button.tsx'
import { Dialog } from '../../components/common/Dialog.tsx'
import { SettingRow } from '../../components/common/SettingRow.tsx'
import { readBackup, writeBackup, type Backup } from '../../storage/backup.ts'
import { describeStorageError } from '../../storage/database.ts'
import { clearLibrary, flush, loadLibrary, readEntries, restoreEntries, useLibrary, type RestoreResult } from '../../stores/library.ts'
import { DEFAULT_PREFERENCES, usePreferences } from '../../stores/preferences.ts'
import { downloadText, PGN_TYPE } from '../../utils/download.ts'

const MAX_FILE_BYTES = 200 * 1024 * 1024
const analyses = (count: number) => `${count.toLocaleString('en')} ${count === 1 ? 'analysis' : 'analyses'}`
const messageOf = (cause: unknown) => (cause instanceof Error && !(cause instanceof DOMException) ? cause.message : describeStorageError(cause))

function formatBytes(bytes: number): string {
  const units = ['kB', 'MB', 'GB']
  let value = bytes / 1000
  let unit = 0
  while (value >= 1000 && unit < units.length - 1) {
    value /= 1000
    unit++
  }
  return `${value.toLocaleString('en', { maximumFractionDigits: value < 10 ? 1 : 0 })} ${units[unit]}`
}

async function downloadBackup(): Promise<void> {
  const { update: _update, ...preferences } = usePreferences.getState()
  const parts = writeBackup(await readEntries(), preferences)
  const now = new Date()
  const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-')
  downloadText(`boardzero-backup-${date}.json`, new Blob(parts), 'application/json')
}

function BackupButton({ onError }: { onError: (message: string) => void }) {
  const [busy, setBusy] = useState(false)
  return (
    <Button
      icon={Download}
      disabled={busy}
      onClick={() => {
        setBusy(true)
        onError('')
        downloadBackup()
          .catch((cause: unknown) => onError(messageOf(cause)))
          .finally(() => setBusy(false))
      }}
    >
      Download backup
    </Button>
  )
}

function Checkbox({ checked, onChange, children }: { checked: boolean; onChange: (checked: boolean) => void; children: ReactNode }) {
  return (
    <label className="mt-4 flex items-center gap-2.5 py-1 font-medium">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="size-4.5 accent-accent" />
      {children}
    </label>
  )
}

function RestoreDialog({ backup, onClose }: { backup: Backup; onClose: () => void }) {
  const { entries, damaged, createdAt, preferences } = backup
  const [withSettings, setWithSettings] = useState(preferences !== null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<RestoreResult | null>(null)

  const restore = async () => {
    setBusy(true)
    setError('')
    try {
      const outcome = await restoreEntries(entries)
      if (withSettings && preferences) usePreferences.getState().update(preferences)
      setResult(outcome)
    } catch (cause) {
      setError(messageOf(cause))
    }
    setBusy(false)
  }

  if (result) {
    return (
      <Dialog title="Backup restored" onClose={onClose}>
        <ul className="space-y-1">
          <li>{`${analyses(result.added)} added.`}</li>
          {result.replaced > 0 && <li>{`${analyses(result.replaced)} updated to the newer version in the backup.`}</li>}
          {result.kept > 0 && <li>{`${analyses(result.kept)} left unchanged, because this browser has the same or a newer version.`}</li>}
          {withSettings && <li>Settings restored.</li>}
        </ul>
        <div className="mt-5 flex justify-end">
          <Button variant="primary" onClick={onClose}>
            Done
          </Button>
        </div>
      </Dialog>
    )
  }

  return (
    <Dialog title="Restore this backup?" onClose={onClose}>
      <p>
        {`It has ${analyses(entries.length)}`}
        {createdAt > 0 && ` and was made on ${new Date(createdAt).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' })}`}.
      </p>
      <p className="mt-2 text-muted">
        Nothing is deleted. If an analysis is in both places, the one edited last is kept.
      </p>
      {damaged > 0 && (
        <p className="mt-2 font-medium text-danger">
          {damaged === 1 ? 'One entry in the file is damaged and will be left out.' : `${damaged} entries in the file are damaged and will be left out.`}
        </p>
      )}
      {preferences && (
        <Checkbox checked={withSettings} onChange={setWithSettings}>
          Also restore settings
        </Checkbox>
      )}
      <p role="alert" className="min-h-5 text-danger">
        {error}
      </p>
      <div className="mt-2 flex justify-end gap-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" disabled={busy} onClick={() => void restore()}>
          {busy ? 'Restoring…' : 'Restore'}
        </Button>
      </div>
    </Dialog>
  )
}

function ClearDialog({ count, onClose }: { count: number; onClose: () => void }) {
  const [withSettings, setWithSettings] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const clear = async () => {
    setBusy(true)
    try {
      await clearLibrary()
      track('analysis_deleted', { scope: 'all' })
      if (withSettings) usePreferences.getState().update(DEFAULT_PREFERENCES)
      onClose()
    } catch (cause) {
      setError(messageOf(cause))
      setBusy(false)
    }
  }

  return (
    <Dialog title="Delete all saved analyses?" onClose={onClose}>
      <p className="flex gap-3">
        <TriangleAlert aria-hidden size={20} className="shrink-0 text-danger" />
        <span>
          <strong className="font-semibold">{analyses(count)}</strong> with their variations, comments and reviews will be deleted from this browser.
          This can’t be undone, and only a backup file can bring them back.
        </span>
      </p>
      <Checkbox checked={withSettings} onChange={setWithSettings}>
        Also reset settings
      </Checkbox>
      <p role="alert" className="min-h-5 text-danger">
        {error}
      </p>
      <div className="mt-2 flex flex-wrap justify-end gap-2">
        <span className="mr-auto">
          <BackupButton onError={setError} />
        </span>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="danger" disabled={busy} onClick={() => void clear()}>
          Delete all
        </Button>
      </div>
    </Dialog>
  )
}

interface Usage {
  bytes: number
  quota: number
  persisted: boolean
}

/** Measures again whenever the library changes. */
function useUsage(): Usage | null {
  const [usage, setUsage] = useState<Usage | null>(null)
  useEffect(() => {
    let current = true
    const measure = async () => {
      try {
        // Missing on plain http addresses and in some private windows; the size is then not shown.
        const [estimate, persisted] = await Promise.all([navigator.storage?.estimate(), navigator.storage?.persisted()])
        if (current && estimate?.usage !== undefined) setUsage({ bytes: estimate.usage, quota: estimate.quota ?? 0, persisted: persisted === true })
      } catch {
        // Only the size is missing then.
      }
    }
    void measure()
    const unsubscribe = useLibrary.subscribe((state, previous) => {
      if (state.records !== previous.records) void measure()
    })
    return () => {
      current = false
      unsubscribe()
    }
  }, [])
  return usage
}

/** Rows about the data this browser keeps. */
export function StorageSettings() {
  const { records, damaged, loadError } = useLibrary()
  const usage = useUsage()
  const [error, setError] = useState('')
  const [dialog, setDialog] = useState<{ type: 'restore'; backup: Backup } | { type: 'clear' } | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const closeDialog = () => setDialog(null)
  const count = (records?.length ?? 0) + damaged.length

  useEffect(() => {
    void flush().then(loadLibrary)
  }, [])

  const choose = async (file: File) => {
    setError('')
    try {
      if (file.size > MAX_FILE_BYTES) throw new Error('This file is larger than 200 MB, which is too large for a BoardZero backup.')
      const text = await file.text().catch(() => {
        throw new Error('This file could not be read.')
      })
      setDialog({ type: 'restore', backup: readBackup(text) })
    } catch (cause) {
      setError(messageOf(cause))
    }
  }

  return (
    <>
      <SettingRow
        title="Saved analyses"
        hint={
          usage
            ? `This site uses ${formatBytes(usage.bytes)} of the ${formatBytes(usage.quota)} the browser allows.${
                usage.persisted ? ' The browser will not clear it on its own.' : ' The browser may clear it if the device runs out of space, so keep a backup.'
              }`
            : 'Kept in this browser on this device only.'
        }
      >
        <span data-testid="saved-count" className="font-semibold tabular-nums">
          {records ? records.length.toLocaleString('en') : loadError ? 'Unavailable' : '…'}
        </span>
      </SettingRow>
      <SettingRow
        title="Backup"
        hint={`One file with every saved analysis, its reviews and your settings.${damaged.length > 0 ? ' Damaged entries are not included.' : ''}`}
      >
        <BackupButton onError={setError} />
      </SettingRow>
      <SettingRow title="Restore" hint="Adds the analyses of a backup file to this browser.">
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          aria-label="Backup file"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) void choose(file)
          }}
        />
        <Button icon={FileUp} onClick={() => fileInput.current?.click()}>
          Choose backup
        </Button>
      </SettingRow>
      <SettingRow title="Export PGN" hint="All saved games in one file that other chess programs can open.">
        <Button
          icon={Download}
          disabled={!records?.length}
          onClick={() => {
            downloadText('boardzero-games.pgn', records!.map(({ pgn }) => pgn.trimEnd()).join('\n\n') + '\n', PGN_TYPE)
            track('pgn_exported', { export_status: 'complete', export_type: 'library', game_count_bucket: gameBucket(records!.length) })
          }}
        >
          Export PGN
        </Button>
      </SettingRow>
      <SettingRow title="Clear local data" hint="Deletes every saved analysis from this browser.">
        <Button icon={Trash2} disabled={count === 0} onClick={() => setDialog({ type: 'clear' })}>
          Delete all
        </Button>
      </SettingRow>
      {(error || loadError) && (
        <p role="alert" className="px-4 py-3 font-medium text-danger">
          {error || loadError}
        </p>
      )}
      {dialog?.type === 'restore' && <RestoreDialog backup={dialog.backup} onClose={closeDialog} />}
      {dialog?.type === 'clear' && <ClearDialog count={count} onClose={closeDialog} />}
    </>
  )
}
