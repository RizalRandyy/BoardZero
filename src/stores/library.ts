import { create } from 'zustand'
import { pathTo, endOfLine, ROOT_ID, type Game } from '../chess/game.ts'
import { parsePgn } from '../chess/pgn.ts'
import { planRestore, type BackupEntry } from '../storage/backup.ts'
import { describeStorageError, putNow, transact } from '../storage/database.ts'
import { defaultName, describeGame, packEvaluations, readRecord, unpackEvaluations, type RecordFilter, type SavedAnalysis, type SortOrder } from '../storage/records.ts'
import { useEngine } from './engine.ts'
import { useGame } from './game.ts'
import { useReview } from './review.ts'

const AUTOSAVE_MS = 700

interface LibraryState {
  /** Null until the list has been read. */
  records: readonly SavedAnalysis[] | null
  /** Ids of stored entries that can't be read. */
  damaged: readonly string[]
  /** Set when the list could not be read. */
  loadError: string
  /** Set when the last automatic save failed. */
  saveError: string
  /** Which saved analysis each game opened in this tab belongs to, by the game's `origin`. */
  links: ReadonlyMap<number, string>
  /** What the list shows. Kept here so that it is the same after opening a game and coming back. */
  view: { query: string; order: SortOrder; filter: RecordFilter; limit: number }
}

export const LIST_PAGE = 50

export const useLibrary = create<LibraryState>()(() => ({
  records: null,
  damaged: [],
  loadError: '',
  saveError: '',
  links: new Map(),
  view: { query: '', order: 'newest', filter: 'all', limit: LIST_PAGE },
}))

/** Changes what the list shows. Anything but asking for more starts again from its beginning. */
export function setView(changes: Partial<LibraryState['view']>): void {
  useLibrary.setState(({ view }) => ({ view: { ...view, limit: LIST_PAGE, ...changes } }))
}

/** Latest stored state of the entries that games in this tab belong to. */
const linked = new Map<string, SavedAnalysis>()

/** Keeps the list in other tabs up to date. */
const channel = 'BroadcastChannel' in globalThis ? new BroadcastChannel('boardzero.library') : null

export async function loadLibrary(): Promise<void> {
  try {
    const stored = await transact<unknown[]>(['analyses'], 'readonly', (store) => store('analyses').getAll())
    const records: SavedAnalysis[] = []
    const damaged: string[] = []
    for (const raw of stored) {
      const record = readRecord(raw)
      if (record) records.push(record)
      else damaged.push(String((raw as { id?: unknown }).id))
    }
    const stillThere = new Set(records.map(({ id }) => id))
    useLibrary.setState(({ links }) => ({
      records,
      damaged,
      loadError: '',
      links: new Map([...links].filter(([, id]) => stillThere.has(id))),
    }))
    for (const record of records) if (linked.has(record.id)) linked.set(record.id, record)
  } catch (cause) {
    console.error(cause)
    useLibrary.setState({ loadError: describeStorageError(cause) })
  }
}

if (channel) {
  channel.onmessage = () => {
    if (useLibrary.getState().records || linked.size > 0) void loadLibrary()
  }
}

function changed(update: (records: readonly SavedAnalysis[]) => readonly SavedAnalysis[]): void {
  useLibrary.setState(({ records }) => ({ records: records && update(records) }))
  channel?.postMessage('changed')
}

/** Asks the browser not to clear saved analyses when the disk runs low. It may decline. */
function requestPersistence(): void {
  void navigator.storage?.persist?.().catch(() => false)
}

/** The openings are only loaded once something is saved. Without them, saving still works. */
async function openingFor(game: Game) {
  try {
    const { openingOf } = await import('../chess/openings.ts')
    return openingOf(pathTo(game, endOfLine(game, ROOT_ID)).map((node) => node.fen))
  } catch {
    return null
  }
}

/** randomUUID is missing on plain http addresses, such as a development server opened from a phone. */
const newId = (): string =>
  crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('')

async function createRecord(game: Game, name: string, now: number): Promise<SavedAnalysis> {
  return { id: newId(), name, createdAt: now, updatedAt: now, ...describeGame(game, await openingFor(game)) }
}

const evaluationsOf = (id: string, game: Game) =>
  packEvaluations(id, game, useEngine.getState().known, useReview.getState().results)

/** Saves the game on the board as a new entry and keeps that entry up to date from then on. */
export async function saveCurrent(name: string): Promise<void> {
  const { game, origin } = useGame.getState()
  const record = await createRecord(game, name.trim() || defaultName(game), Date.now())
  await transact(['analyses', 'evaluations'], 'readwrite', (store) => {
    store('evaluations').add(evaluationsOf(record.id, game))
    return store('analyses').add(record)
  }).catch((cause: unknown) => {
    throw new Error(describeStorageError(cause), { cause })
  })
  linked.set(record.id, record)
  useLibrary.setState(({ links }) => ({ links: new Map(links).set(origin, record.id), saveError: '' }))
  changed((records) => [...records, record])
  requestPersistence()
}

/** Changes a stored entry if it still exists. Returns the result, or null when it is gone. */
async function updateRecord(id: string, changes: Partial<SavedAnalysis>, evaluations?: object): Promise<SavedAnalysis | null> {
  let updated: SavedAnalysis | null = null
  await transact(['analyses', 'evaluations'], 'readwrite', (store) => {
    const request = store('analyses').get(id)
    request.addEventListener('success', () => {
      const record = readRecord(request.result)
      if (!record) return
      updated = { ...record, ...changes }
      store('analyses').put(updated)
      if (evaluations) store('evaluations').put(evaluations)
    })
    return request
  })
  if (updated && linked.has(id)) linked.set(id, updated)
  if (updated) changed((records) => records.map((record) => (record.id === id ? updated! : record)))
  return updated
}

export async function renameRecord(id: string, name: string): Promise<void> {
  if (!name.trim()) return
  await updateRecord(id, { name: name.trim() })
}

function unlink(id: string): void {
  linked.delete(id)
  useLibrary.setState(({ links }) => ({ links: new Map([...links].filter(([, entry]) => entry !== id)) }))
}

export async function deleteRecord(id: string): Promise<void> {
  if (pending?.id === id) cancelPending()
  await transact(['analyses', 'evaluations'], 'readwrite', (store) => {
    store('evaluations').delete(id)
    return store('analyses').delete(id)
  })
  unlink(id)
  useLibrary.setState(({ damaged }) => ({ damaged: damaged.filter((entry) => entry !== id) }))
  changed((records) => records.filter((record) => record.id !== id))
}

/** Puts a saved analysis on the board, with its engine results. Returns what had to be left out. */
export async function openRecord(id: string): Promise<string[]> {
  await flush()
  const [raw, evaluations] = await Promise.all([
    transact<unknown>(['analyses'], 'readonly', (store) => store('analyses').get(id)),
    transact<unknown>(['evaluations'], 'readonly', (store) => store('evaluations').get(id)).catch(() => undefined),
  ])
  const record = readRecord(raw)
  if (!record) throw new Error('This analysis no longer exists. It may have been deleted in another tab.')
  const { game, warnings } = parsePgn(record.pgn)
  const restored = unpackEvaluations(evaluations, game)
  useEngine.getState().restore(restored.known)
  useReview.getState().restore(restored.review)
  linked.set(id, record)
  useGame.getState().open(game)
  useLibrary.setState(({ links }) => ({ links: new Map(links).set(useGame.getState().origin, id), saveError: '' }))
  return warnings
}

export interface ImportResult {
  saved: number
  /** Position in the file and reason for every game that was left out. */
  failed: { index: number; reason: string }[]
}

/** Saves many games, a few at a time so the page stays responsive. What was saved before a stop is kept. */
export async function importGames(
  pgns: readonly string[],
  onProgress: (done: number) => void,
  signal: AbortSignal,
): Promise<ImportResult> {
  const result: ImportResult = { saved: 0, failed: [] }
  let batch: SavedAnalysis[] = []
  let pause = performance.now()
  const start = Date.now()

  const store = async () => {
    const records = batch
    batch = []
    if (records.length === 0) return
    await transact(['analyses'], 'readwrite', (open) => records.map((record) => open('analyses').add(record)).at(-1)!)
    result.saved += records.length
    changed((existing) => [...existing, ...records])
  }

  try {
    for (const [index, pgn] of pgns.entries()) {
      if (signal.aborted) break
      try {
        const { game } = parsePgn(pgn)
        // Later games of a file get slightly older times, so "newest first" keeps the order of the file.
        batch.push(await createRecord(game, defaultName(game), start - index))
      } catch (cause) {
        result.failed.push({ index, reason: cause instanceof Error ? cause.message : 'This game could not be read.' })
      }
      if (batch.length >= 200) await store()
      if (performance.now() - pause > 30) {
        onProgress(index + 1)
        await new Promise((resolve) => setTimeout(resolve))
        pause = performance.now()
      }
    }
    await store()
  } catch (cause) {
    throw new Error(describeStorageError(cause), { cause })
  }
  if (result.saved > 0) requestPersistence()
  return result
}

/** Everything that is stored, for a backup. */
export async function readEntries(): Promise<BackupEntry[]> {
  await flush()
  let evaluations: IDBRequest<unknown[]>
  const records = await transact<unknown[]>(['analyses', 'evaluations'], 'readonly', (store) => {
    evaluations = store('evaluations').getAll()
    return store('analyses').getAll()
  })
  const byId = new Map(evaluations!.result.map((entry) => [(entry as { id: string }).id, entry as object]))
  return records.flatMap((raw) => {
    const record = readRecord(raw)
    return record ? [{ record, evaluations: byId.get(record.id) ?? null }] : []
  })
}

export interface RestoreResult {
  added: number
  replaced: number
  kept: number
}

/** Adds the entries of a backup, all of them or none if something fails. */
export async function restoreEntries(entries: readonly BackupEntry[]): Promise<RestoreResult> {
  await flush()
  const result: RestoreResult = { added: 0, replaced: 0, kept: 0 }
  const replaced: string[] = []
  await transact(['analyses', 'evaluations'], 'readwrite', (store) => {
    const analyses = store('analyses')
    const evaluations = store('evaluations')
    for (const entry of entries) {
      const { id } = entry.record
      const stored = analyses.get(id)
      const storedEvaluations = evaluations.get(id)
      // Requests finish in order, so both are known here.
      storedEvaluations.onsuccess = () => {
        const plan = planRestore(entry, stored.result, storedEvaluations.result)
        if (plan === 'keep') {
          result.kept++
          return
        }
        if (plan === 'add') result.added++
        else {
          result.replaced++
          replaced.push(id)
        }
        analyses.put(entry.record)
        if (entry.evaluations) evaluations.put(entry.evaluations)
        else evaluations.delete(id)
      }
    }
    return analyses.count()
  }).catch((cause: unknown) => {
    throw new Error(describeStorageError(cause), { cause })
  })
  // An older version that is still on the board must not be saved over the restored one.
  replaced.forEach(unlink)
  await loadLibrary()
  channel?.postMessage('changed')
  requestPersistence()
  return result
}

/** Deletes every saved analysis, including damaged ones. The game on the board stays, unsaved. */
export async function clearLibrary(): Promise<void> {
  cancelPending()
  await writing
  await transact(['analyses', 'evaluations'], 'readwrite', (store) => {
    store('evaluations').clear()
    return store('analyses').clear()
  }).catch((cause: unknown) => {
    throw new Error(describeStorageError(cause), { cause })
  })
  linked.clear()
  useLibrary.setState({ links: new Map(), saveError: '' })
  await loadLibrary()
  channel?.postMessage('changed')
}

/** Ties the game on the board to its saved entry again after a reload. */
export async function relink(id: string, pgn: string): Promise<void> {
  const { origin, game } = useGame.getState()
  const [raw, evaluations] = await Promise.all([
    transact<unknown>(['analyses'], 'readonly', (store) => store('analyses').get(id)),
    transact<unknown>(['evaluations'], 'readonly', (store) => store('evaluations').get(id)),
  ])
  const record = readRecord(raw)
  // Deleted or changed in another tab: the game on the board is then no longer that entry.
  if (record?.pgn !== pgn) return
  const restored = unpackEvaluations(evaluations, game)
  useEngine.getState().restore(restored.known)
  useReview.getState().restore(restored.review)
  linked.set(id, record)
  useLibrary.setState(({ links }) => ({ links: new Map(links).set(origin, id) }))
  // Something may have been played in the meantime.
  if (useGame.getState().game !== game) schedule(true)
}

/* Automatic saving: once a game has been saved, every later change is written to its entry. */

interface Change {
  id: string
  game: Game
  edited: boolean
}

let pending: Change | null = null
/** Changes that are being written right now. */
let active: Change | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let writing: Promise<void> = Promise.resolve()

function cancelPending(): void {
  clearTimeout(timer)
  pending = null
}

async function write(change: Change): Promise<void> {
  const { id, game, edited } = change
  active = change
  try {
    const changes = edited ? { ...describeGame(game, await openingFor(game)), updatedAt: Date.now() } : {}
    // Gone in the meantime, for example deleted in another tab: do not bring it back.
    if (!(await updateRecord(id, changes, evaluationsOf(id, game)))) unlink(id)
    useLibrary.setState({ saveError: '' })
  } catch (cause) {
    console.error(cause)
    useLibrary.setState({ saveError: describeStorageError(cause) })
  }
  active = null
}

/** Writes what is not stored yet when the page may be about to close. */
function saveBeforeClosing(): void {
  const change = pending ?? active
  const record = change && linked.get(change.id)
  if (!change || !record) return
  const { id, game } = change
  const edited = change.edited || (active?.id === id && active.edited)
  const updated = edited ? { ...record, ...describeGame(game, { eco: record.eco, name: record.opening }), updatedAt: Date.now() } : record
  const stored = putNow({ analyses: updated, evaluations: evaluationsOf(id, game) })
  // The page may stay open after all, so the normal way follows and also updates the opening.
  void stored?.catch(() => undefined)
  void flush()
}

/** Writes waiting changes now. */
export function flush(): Promise<void> {
  if (pending) {
    const next = pending
    cancelPending()
    writing = writing.then(() => write(next))
  }
  return writing
}

function schedule(edited: boolean): void {
  const { game, origin, exploring } = useGame.getState()
  const id = useLibrary.getState().links.get(origin)
  if (!id || exploring) return
  if (pending && pending.id !== id) void flush()
  pending = { id, game, edited: edited || pending?.edited === true }
  clearTimeout(timer)
  timer = setTimeout(() => void flush(), AUTOSAVE_MS)
}

useGame.subscribe((state, previous) => {
  // Opening another game or leaving the explorer changes the board, but not the saved game.
  if (state.origin === previous.origin && state.exploring === previous.exploring && state.game !== previous.game) schedule(true)
})
useEngine.subscribe((state, previous) => {
  if (state.known !== previous.known) schedule(false)
})
useReview.subscribe(() => schedule(false))

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveBeforeClosing()
  })
  window.addEventListener('pagehide', saveBeforeClosing)
}

/** The saved entry of the game on the board, if there is one. */
export const useLinkedId = (): string | undefined => {
  const origin = useGame((state) => state.origin)
  return useLibrary((state) => state.links.get(origin))
}
