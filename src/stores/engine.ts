import { create } from 'zustand'
import { turnOf } from '../chess/position.ts'
import type { EngineClient } from '../engine/engineClient.ts'
import { toWhiteView, type Score } from '../engine/score.ts'
import { startStockfish } from '../engine/stockfish.ts'
import type { SearchLimit } from '../engine/uci.ts'

const UPDATE_MS = 100
const CACHE_SIZE = 500
const KNOWN_SIZE = 5000
/** Interrupted searches are worth keeping from this depth on. */
const USEFUL_DEPTH = 10
/** One line at a moderate depth: quick enough to cover a whole game. */
const BATCH: EngineSettings = { limit: { type: 'depth', depth: 14 }, multiPv: 1 }

export interface EngineTarget {
  /** Identifies the position together with the moves that led to it. */
  key: string
  fen: string
  startFen: string
  moves: readonly string[]
}

export interface EngineSettings {
  limit: SearchLimit
  multiPv: number
}

export interface EngineLine {
  score: Score
  depth: number
  pv: readonly string[]
}

export interface Analysis {
  key: string
  fen: string
  lines: readonly EngineLine[]
  depth: number
  nodes: number
  nodesPerSecond: number
}

interface EngineState {
  /** Deepest result so far for every position analyzed since the page was opened. */
  known: ReadonlyMap<string, Analysis>
  /** Progress while a list of positions is being analyzed. */
  batch: { done: number; total: number } | null
  status: 'idle' | 'loading' | 'searching' | 'done' | 'stopped' | 'error'
  error: string
  /** Results for one position. Compare `key` with the position on the board before showing them. */
  analysis: Analysis | null
  /** Most recent score of any position, so the bar can hold still until the next one arrives. */
  lastScore: Score | null
  /** Analyzes a position, reusing finished results unless `fresh` is set. */
  analyze: (target: EngineTarget, settings: EngineSettings, fresh?: boolean) => void
  /** Analyzes those positions that have no result yet, one after another. Any other request ends it; finished results stay. */
  analyzeAll: (targets: readonly EngineTarget[]) => void
  /** Analyzes every given position with its own settings, passing on each finished result. */
  analyzeEach: (targets: readonly EngineTarget[], settings: EngineSettings, onResult: (analysis: Analysis) => void) => void
  /** Adds results from an earlier visit, unless something better is known already. */
  restore: (analyses: readonly Analysis[]) => void
  stop: () => void
  /** Stops and forgets the current results, for positions that need no analysis. */
  clear: () => void
}

/** The result to show for a position: the running search once it has caught up with what is known. */
export function bestAnalysis(
  { analysis, known, status }: Pick<EngineState, 'analysis' | 'known' | 'status'>,
  key: string,
): Analysis | null {
  const live = analysis?.key === key ? analysis : null
  const earlier = known.get(key) ?? null
  if (!live || !earlier) return live ?? earlier
  return status === 'done' || live.depth >= earlier.depth ? live : earlier
}

let client: EngineClient | null = null
/** Finished analyses, oldest first. */
const cache = new Map<string, Analysis>()

export const useEngine = create<EngineState>()((set, get) => {
  let flushTimer: ReturnType<typeof setTimeout> | undefined
  /** Changes with every request, so late callbacks of an earlier one are recognized. */
  let current = 0

  const remember = (analysis: Analysis) => {
    const { known } = get()
    if (!analysis.lines[0] || (known.get(analysis.key)?.depth ?? 0) > analysis.depth) return
    const next = new Map(known)
    next.delete(analysis.key)
    next.set(analysis.key, analysis)
    if (next.size > KNOWN_SIZE) next.delete(next.keys().next().value!)
    set({ known: next })
  }

  /** Ends whatever was running, from the point of view of this store. */
  const begin = () => {
    const { analysis, batch } = get()
    if (analysis && analysis.depth >= USEFUL_DEPTH) remember(analysis)
    if (batch) set({ batch: null })
    clearTimeout(flushTimer)
    flushTimer = undefined
    return ++current
  }

  const fail = (reason: string) => {
    begin()
    client = null
    set({ status: 'error', error: reason })
  }

  /** Runs one search. `onUpdate` gets partial results, a few times a second at most. */
  const search = (
    id: number,
    target: EngineTarget,
    { limit, multiPv }: EngineSettings,
    onUpdate: ((analysis: Analysis) => void) | null,
    onDone: (analysis: Analysis) => void,
  ) => {
    let analysis: Analysis = { key: target.key, fen: target.fen, lines: [], depth: 0, nodes: 0, nodesPerSecond: 0 }
    const turn = turnOf(target.fen)
    const flush = () => {
      flushTimer = undefined
      if (id === current && analysis.lines[0]) onUpdate?.(analysis)
    }
    client ??= startStockfish(fail)
    client.search({
      startFen: target.startFen,
      moves: target.moves,
      limit,
      multiPv,
      onInfo: (info) => {
        if (id !== current) return
        const lines = [...analysis.lines]
        lines[info.multiPv - 1] = { score: toWhiteView(info.score, turn), depth: info.depth, pv: info.pv }
        analysis = {
          ...analysis,
          lines,
          depth: lines[0]?.depth ?? 0,
          nodes: info.nodes,
          nodesPerSecond: info.nodesPerSecond,
        }
        // The engine can print hundreds of lines a second; the screen needs about ten.
        if (onUpdate) flushTimer ??= setTimeout(flush, UPDATE_MS)
      },
      onDone: () => {
        if (id !== current) return
        clearTimeout(flushTimer)
        flushTimer = undefined
        onDone(analysis)
      },
    })
  }

  const startingStatus = () => (['idle', 'error', 'loading'].includes(get().status) ? 'loading' : 'searching')

  const runBatch = (
    id: number,
    targets: readonly EngineTarget[],
    settings: EngineSettings,
    onResult?: (analysis: Analysis) => void,
  ) => {
    const run = (index: number) => {
      const target = targets[index]
      if (!target) {
        set({ status: 'stopped', batch: null })
        return
      }
      set({ status: startingStatus(), batch: { done: index, total: targets.length }, error: '' })
      search(id, target, settings, null, (analysis) => {
        set({ status: 'searching' })
        remember(analysis)
        onResult?.(analysis)
        run(index + 1)
      })
    }
    set({ analysis: null })
    run(0)
  }

  return {
    known: new Map(),
    batch: null,
    status: 'idle',
    error: '',
    analysis: null,
    lastScore: null,

    analyze: (target, { limit, multiPv }, fresh = false) => {
      const id = begin()
      const cacheKey = JSON.stringify([target.key, limit, multiPv])
      const cached = fresh ? undefined : cache.get(cacheKey)
      if (cached) {
        client?.stop()
        set({ status: 'done', analysis: cached, lastScore: cached.lines[0]?.score ?? null })
        return
      }

      set({ status: startingStatus(), analysis: null, error: '' })
      search(
        id,
        target,
        { limit, multiPv },
        (analysis) => set({ status: 'searching', analysis, lastScore: analysis.lines[0]?.score ?? null }),
        (analysis) => {
          remember(analysis)
          set({ status: 'done', analysis, lastScore: analysis.lines[0]?.score ?? null })
          cache.set(cacheKey, analysis)
          if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value!)
        },
      )
    },

    analyzeAll: (candidates) => {
      const id = begin()
      const { known } = get()
      runBatch(id, candidates.filter(({ key }) => !known.has(key)), BATCH)
    },

    analyzeEach: (targets, settings, onResult) => runBatch(begin(), targets, settings, onResult),

    restore: (analyses) => analyses.forEach(remember),

    stop: () => {
      const { status } = get()
      if (status !== 'searching' && status !== 'loading') return
      begin()
      client?.stop()
      set({ status: 'stopped' })
    },

    clear: () => {
      begin()
      client?.stop()
      if (get().status === 'error') return
      set({ status: client ? 'stopped' : 'idle', analysis: null, lastScore: null })
    },
  }
})
