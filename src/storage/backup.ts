import { sanitizePreferences, type Preferences } from '../stores/preferences.ts'
import { readRecord, type SavedAnalysis } from './records.ts'

const APP = 'BoardZero'
const FORMAT = 1

export interface BackupEntry {
  record: SavedAnalysis
  /** Engine and review results. They are checked again whenever the analysis is opened. */
  evaluations: object | null
}

export interface Backup {
  createdAt: number
  entries: BackupEntry[]
  /** Entries in the file that can't be read. */
  damaged: number
  preferences: Preferences | null
}

/** Writes a backup as JSON, in pieces so that a large library never needs to be one huge string. */
export function writeBackup(entries: readonly BackupEntry[], preferences: Preferences, now = Date.now()): string[] {
  const head = { app: APP, format: FORMAT, createdAt: new Date(now).toISOString(), preferences }
  return [
    `${JSON.stringify(head).slice(0, -1)},"analyses":[\n`,
    ...entries.map((entry, index) => (index > 0 ? ',\n' : '') + JSON.stringify(entry)),
    '\n]}\n',
  ]
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Reads a backup file. Throws an error with a message for the user when it is not one. */
export function readBackup(text: string): Backup {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('This file is not a complete BoardZero backup. To add games from a PGN file, use Import games in My Analyses.')
  }
  if (!isObject(raw) || raw.app !== APP || !Array.isArray(raw.analyses)) throw new Error('This file is not a BoardZero backup.')
  if (typeof raw.format !== 'number' || raw.format > FORMAT) {
    throw new Error('This backup was made by a newer version of BoardZero. Reload the page to update, then try again.')
  }

  // An id that appears twice would be restored twice; the last one counts.
  const entries = new Map<string, BackupEntry>()
  let damaged = 0
  for (const item of raw.analyses as unknown[]) {
    const record = isObject(item) ? readRecord(item.record) : null
    if (!record) {
      damaged++
      continue
    }
    const { evaluations } = item as { evaluations?: unknown }
    entries.set(record.id, { record, evaluations: isObject(evaluations) ? { ...evaluations, id: record.id } : null })
  }
  return {
    createdAt: Date.parse(String(raw.createdAt)) || 0,
    entries: [...entries.values()],
    damaged,
    preferences: isObject(raw.preferences) ? sanitizePreferences(raw.preferences) : null,
  }
}

const resultCount = (evaluations: unknown) =>
  isObject(evaluations)
    ? [evaluations.known, evaluations.review].reduce<number>((sum, list) => sum + (Array.isArray(list) ? list.length : 0), 0)
    : 0

/** What to do with an entry from a backup, given what is stored under its id. Newer work is never replaced. */
export function planRestore(entry: BackupEntry, stored: unknown, storedEvaluations: unknown): 'add' | 'replace' | 'keep' {
  if (stored === undefined) return 'add'
  const current = readRecord(stored)
  if (!current || entry.record.updatedAt > current.updatedAt) return 'replace'
  // Reviewing a game does not change when it was edited, so the same edit can have more results.
  const same = entry.record.updatedAt === current.updatedAt && entry.record.pgn === current.pgn
  return same && resultCount(entry.evaluations) > resultCount(storedEvaluations) ? 'replace' : 'keep'
}
