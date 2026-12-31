/** `analyses` holds what the list shows; `evaluations` holds the larger engine results by the same id. */
export type StoreName = 'analyses' | 'evaluations'

const NAME = 'boardzero'
const VERSION = 1

let connection: Promise<IDBDatabase> | null = null
/** The open connection, for the moment when a page closes and nothing can be awaited anymore. */
let ready: IDBDatabase | null = null

function connect(): Promise<IDBDatabase> {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(NAME, VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      db.createObjectStore('analyses' satisfies StoreName, { keyPath: 'id' })
      db.createObjectStore('evaluations' satisfies StoreName, { keyPath: 'id' })
    }
    request.onsuccess = () => {
      const db = request.result
      const forget = () => {
        db.close()
        connection = null
        ready = null
      }
      // Another tab with a newer version of the app must be able to upgrade.
      db.onversionchange = forget
      db.onclose = forget
      ready = db
      resolve(db)
    }
    request.onerror = () => reject(request.error ?? new Error('The database could not be opened.'))
  }).catch((cause: unknown) => {
    connection = null
    throw cause
  })
  return connection
}

/**
 * Runs `work` in one transaction: either all of its changes are stored or none. Resolves with the
 * result of the request that `work` returns, once everything is safely written.
 */
export async function transact<T>(
  stores: readonly StoreName[],
  mode: IDBTransactionMode,
  work: (store: (name: StoreName) => IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await connect()
  return new Promise<T>((resolve, reject) => {
    const transaction = db.transaction(stores, mode)
    const request = work((name) => transaction.objectStore(name))
    transaction.oncomplete = () => resolve(request.result)
    transaction.onabort = () => reject(transaction.error ?? new Error('The change was not stored.'))
  })
}

/**
 * Stores entries at once, without checking what is there. For a page that is about to close: only
 * requests made before it is gone are carried out. Returns null when there is no open connection.
 */
export function putNow(entries: Partial<Record<StoreName, object>>): Promise<void> | null {
  if (!ready) return null
  try {
    const transaction = ready.transaction(Object.keys(entries), 'readwrite')
    for (const [name, entry] of Object.entries(entries)) transaction.objectStore(name).put(entry)
    transaction.commit()
    return new Promise((resolve, reject) => {
      transaction.oncomplete = () => resolve()
      transaction.onabort = () => reject(transaction.error ?? new Error('The change was not stored.'))
    })
  } catch {
    return null
  }
}

export function describeStorageError(cause: unknown): string {
  if (cause instanceof DOMException && cause.name === 'QuotaExceededError') {
    return 'The browser has no storage space left for this site. Delete some saved analyses or free up disk space.'
  }
  return 'The browser’s storage can’t be used. It may be blocked in the privacy settings or in a private window.'
}
