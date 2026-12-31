import { create } from 'zustand'
import { endOfLine, positionKey, ROOT_ID, type Game } from '../chess/game.ts'
import type { ReviewResult } from '../storage/records.ts'
import { useEngine, type EngineTarget } from './engine.ts'
import { useGame } from './game.ts'
import type { Preferences } from './preferences.ts'

/** The time limit keeps a single hard position from holding up the whole review. */
export const REVIEW_LIMITS: Readonly<Record<Preferences['reviewSpeed'], { depth: number; seconds: number }>> = {
  fast: { depth: 12, seconds: 1 },
  standard: { depth: 14, seconds: 2 },
  deep: { depth: 18, seconds: 10 },
}

interface ReviewState {
  /**
   * Results by position key. Kept apart from the results of normal analysis, which vary in depth and
   * number of lines, so that every move of a game is judged by the same measure.
   */
  results: ReadonlyMap<string, ReviewResult>
  /** Analyzes the positions that have no result of this quality yet. */
  start: (game: Game, targets: readonly EngineTarget[], speed: Preferences['reviewSpeed']) => void
  /** Adds results from an earlier visit, unless deeper ones are there already. */
  restore: (results: readonly ReviewResult[]) => void
}

const mainLineKey = (game: Game) => positionKey(game, endOfLine(game, ROOT_ID))

/** The main line under review. */
let reviewing = ''

export const useReview = create<ReviewState>()((set, get) => ({
  results: new Map(),
  restore: (restored) => {
    const results = new Map(get().results)
    for (const result of restored) {
      const { key } = result.analysis
      if ((results.get(key)?.requested ?? 0) < result.requested) results.set(key, result)
    }
    set({ results })
  },
  start: (game, targets, speed) => {
    const { depth, seconds } = REVIEW_LIMITS[speed]
    const { results } = get()
    const open = targets.filter(({ key }) => (results.get(key)?.requested ?? 0) < depth)
    if (open.length === 0) return
    reviewing = mainLineKey(game)
    // From the last position to the first: what the engine remembers of the later moves makes its
    // judgement of the earlier ones more consistent.
    useEngine
      .getState()
      .analyzeEach(open.toReversed(), { limit: { type: 'depth', depth, seconds }, multiPv: 2 }, (analysis) => {
        if (!analysis.lines[0]) return
        set((state) => ({ results: new Map(state.results).set(analysis.key, { analysis, requested: depth }) }))
      })
  },
}))

// A review of a game that is no longer open would only keep the engine busy.
useGame.subscribe(({ game, exploring }, previous) => {
  if (!reviewing || exploring || game === previous.game) return
  if (!useEngine.getState().batch) reviewing = ''
  else if (!mainLineKey(game).startsWith(reviewing)) {
    reviewing = ''
    useEngine.getState().stop()
  }
})
