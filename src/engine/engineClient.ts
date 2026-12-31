import { goCommand, parseInfo, positionCommand, type SearchLimit, type UciInfo } from './uci.ts'

const DOWNLOAD_TIMEOUT_MS = 120_000
const BOOT_TIMEOUT_MS = 30_000
const STOP_TIMEOUT_MS = 5_000
const HASH_MB = 32

export interface SearchRequest {
  startFen: string
  moves: readonly string[]
  limit: SearchLimit
  multiPv: number
  onInfo: (info: UciInfo) => void
  /** Called once the search ends, unless a newer search replaced it. */
  onDone: () => void
}

/** The part of Worker this client uses, so tests can stand in for the real engine. */
export type EngineWorker = Pick<Worker, 'postMessage' | 'terminate' | 'onmessage' | 'onerror'>

type Phase = 'booting' | 'ready' | 'searching' | 'stopping' | 'closed'

/**
 * Runs one search at a time on one worker.
 *
 * UCI output does not say which position it belongs to. So a new search never starts until the
 * engine has confirmed the end of the previous one with "bestmove", and anything printed in between
 * is dropped. That is what keeps results of an old position from showing up on a new one.
 */
export class EngineClient {
  private worker: EngineWorker | null = null
  private readonly onFailure: (reason: string) => void
  private phase: Phase = 'booting'
  private active: SearchRequest | null = null
  private pending: SearchRequest | null = null
  private timer: ReturnType<typeof setTimeout> | undefined
  private multiPv = 1

  constructor(createWorker: () => Promise<EngineWorker>, onFailure: (reason: string) => void) {
    this.onFailure = onFailure
    this.watch(DOWNLOAD_TIMEOUT_MS, 'The engine took too long to download.')
    void this.boot(createWorker)
  }

  /** Replaces any running or waiting search. */
  search(request: SearchRequest): void {
    if (this.phase === 'closed') return
    this.pending = request
    if (this.phase === 'ready') this.startPending()
    else this.interrupt()
  }

  /** Ends the running search early; its results so far stay valid and `onDone` still fires. */
  stop(): void {
    this.pending = null
    this.interrupt()
  }

  close(): void {
    if (this.phase === 'closed') return
    this.phase = 'closed'
    clearTimeout(this.timer)
    this.active = null
    this.pending = null
    if (!this.worker) return
    this.worker.onmessage = null
    this.worker.onerror = null
    this.worker.terminate()
  }

  private async boot(createWorker: () => Promise<EngineWorker>): Promise<void> {
    try {
      const worker = await createWorker()
      if (this.phase === 'closed') {
        worker.terminate()
        return
      }
      this.worker = worker
      worker.onmessage = (event) => this.receive(String(event.data))
      worker.onerror = (event) => {
        console.error('Engine worker error:', event.message)
        this.fail('The engine stopped because of an internal error.')
      }
      this.watch(BOOT_TIMEOUT_MS, 'The engine took too long to start.')
      this.send('uci')
    } catch (cause) {
      this.fail(cause instanceof Error ? cause.message : String(cause))
    }
  }

  private send(command: string): void {
    this.worker?.postMessage(command)
  }

  private watch(ms: number, reason: string): void {
    clearTimeout(this.timer)
    this.timer = setTimeout(() => this.fail(reason), ms)
  }

  private fail(reason: string): void {
    if (this.phase === 'closed') return
    this.close()
    this.onFailure(reason)
  }

  private interrupt(): void {
    if (this.phase !== 'searching') return
    this.phase = 'stopping'
    this.send('stop')
    this.watch(STOP_TIMEOUT_MS, 'The engine stopped responding.')
  }

  private startPending(): void {
    const request = this.pending
    if (!request) return
    this.pending = null
    this.active = request
    this.phase = 'searching'
    if (request.multiPv !== this.multiPv) {
      this.multiPv = request.multiPv
      this.send(`setoption name MultiPV value ${request.multiPv}`)
    }
    this.send(positionCommand(request.startFen, request.moves))
    this.send(goCommand(request.limit))
  }

  private receive(line: string): void {
    if (this.phase === 'booting') {
      if (line === 'uciok') {
        this.send(`setoption name Hash value ${HASH_MB}`)
        this.send('isready')
      } else if (line === 'readyok') {
        clearTimeout(this.timer)
        this.phase = 'ready'
        this.startPending()
      }
      return
    }
    if (!this.active) return

    if (line.startsWith('bestmove')) {
      clearTimeout(this.timer)
      const finished = this.active
      this.active = null
      this.phase = 'ready'
      if (this.pending) this.startPending()
      else finished.onDone()
    } else if (!this.pending) {
      const info = parseInfo(line)
      if (info) this.active.onInfo(info)
    }
  }
}
