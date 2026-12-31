import { useEffect, useMemo } from 'react'
import { engineStarted } from '../analytics/usage.ts'
import { useEngine, type EngineSettings } from '../stores/engine.ts'
import { usePreferences } from '../stores/preferences.ts'
import { useCurrentPosition } from './useCurrentPosition.ts'

export function useEngineSettings(): EngineSettings {
  const type = usePreferences((state) => state.engineLimit)
  const depth = usePreferences((state) => state.engineDepth)
  const seconds = usePreferences((state) => state.engineSeconds)
  const multiPv = usePreferences((state) => state.engineLines)
  return useMemo(() => {
    const limit = type === 'depth' ? { type, depth } : type === 'time' ? { type, seconds } : { type }
    return { limit, multiPv }
  }, [type, depth, seconds, multiPv])
}

/** Keeps the engine on the current position while automatic analysis is on. */
export function useAutoAnalysis(): void {
  const { target, status } = useCurrentPosition()
  const settings = useEngineSettings()
  const auto = usePreferences((state) => state.engineAuto)
  const finished = status.result !== null
  const batchRunning = useEngine((state) => state.batch !== null)

  useEffect(() => {
    // Moving around must not interrupt the analysis of a whole line. This runs again when it ends.
    if (batchRunning) return
    const { analyze, clear } = useEngine.getState()
    if (auto && !finished) {
      analyze(target, settings)
      engineStarted('automatic')
    } else clear()
  }, [auto, finished, batchRunning, target, settings])

  // The worker stays loaded for the next visit, but must not keep calculating in the background.
  useEffect(() => () => useEngine.getState().stop(), [])
}
