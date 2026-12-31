import { useEngine } from '../stores/engine.ts'
import { useGame } from '../stores/game.ts'
import { track } from './analytics.ts'
import type { AnalyticsEvents, EngineTrigger } from './events.ts'

/* Events that need some memory to be counted once per thing the visitor did. */

/** Games that were counted already, by their `origin`. */
const startedGames = new Set<number>()

export function analysisStarted(source: AnalyticsEvents['analysis_started']['source']): void {
  const { origin, exploring } = useGame.getState()
  if (exploring || startedGames.has(origin)) return
  startedGames.add(origin)
  track('analysis_started', { source })
}

export function movePlayed(): void {
  track('move_played')
  analysisStarted('move')
}

type Review = Omit<AnalyticsEvents['game_review_started'], never>
type Run = { trigger: EngineTrigger; startedAt: number } | { trigger: 'review'; startedAt: number; review: Review }

/** The search that is being followed. */
let run: Run | null = null
const sampledGames = new Set<number>()

const seconds = (since: number) => Math.round((performance.now() - since) / 100) / 10

function end(event: 'engine_analysis_completed' | 'engine_analysis_cancelled'): void {
  if (!run) return
  const { startedAt } = run
  if (run.trigger !== 'review') {
    track(event, {
      trigger: run.trigger,
      engine_depth: useEngine.getState().analysis?.depth ?? 0,
      analysis_duration: seconds(startedAt),
    })
  } else if (event === 'engine_analysis_completed') {
    track('game_review_completed', { ...run.review, review_duration: seconds(startedAt) })
  }
  run = null
}

const isRunning = () => ['loading', 'searching'].includes(useEngine.getState().status)

/** Call right after asking the engine for something. Finished results that were only shown again don't count. */
export function engineStarted(trigger: EngineTrigger): void {
  if (!isRunning()) return
  if (run && run.trigger !== 'automatic') end('engine_analysis_cancelled')
  if (trigger === 'automatic') {
    // Automatic analysis follows every step through a game. One search per game stands for all of them.
    const { origin } = useGame.getState()
    if (sampledGames.has(origin)) {
      if (run) run.startedAt = performance.now()
      return
    }
    sampledGames.add(origin)
  }
  run = { trigger, startedAt: performance.now() }
  track('engine_analysis_started', { trigger })
}

export function reviewStarted(review: Review): void {
  if (!isRunning()) return
  run = { trigger: 'review', startedAt: performance.now(), review }
  track('game_review_started', review)
}

/** Call before stopping the engine at the visitor's request. */
export const engineCancelled = () => end('engine_analysis_cancelled')

useEngine.subscribe((state, previous) => {
  if (state.status === 'error' && previous.status !== 'error') {
    track('engine_analysis_failed', { trigger: run?.trigger ?? 'automatic' })
    run = null
    return
  }
  if (!run) return
  if (run.trigger === 'line' || run.trigger === 'review') {
    // A list of positions that runs to its end stops and leaves its batch in one step.
    if (previous.batch && !state.batch) {
      end(state.status === 'stopped' && previous.status !== 'stopped' ? 'engine_analysis_completed' : 'engine_analysis_cancelled')
    }
  } else if (state.status !== previous.status) {
    if (state.status === 'done') end('engine_analysis_completed')
    // Automatic searches also stop because the visitor moved on, which cancels nothing.
    else if (state.status === 'stopped' && run.trigger === 'manual') end('engine_analysis_cancelled')
    else if (state.status === 'stopped') run = null
  }
})
